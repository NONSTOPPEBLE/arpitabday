import { createClient } from "@supabase/supabase-js";

const authMode = import.meta.env.VITE_BIRTHDAY_AUTH_MODE || "local";
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
let supabaseClient;

async function readError(response, fallback) {
  try {
    const body = await response.json();
    return new Error(body.message || fallback);
  } catch {
    return new Error(fallback);
  }
}

function getSupabaseClient() {
  if (authMode !== "supabase") {
    throw new Error("Supabase authentication is not enabled for this preview.");
  }

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  if (!supabaseClient) {
    supabaseClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        storage: window.sessionStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return supabaseClient;
}

function privateAccessError() {
  return new Error(
    "This Google account is not authorized for the private birthday content. Check the recipient UID and Supabase policies.",
  );
}

async function getPrivateBirthdayContent(client) {
  const { data: row, error } = await client
    .from("birthday_content")
    .select("content")
    .eq("id", "main")
    .single();

  if (error) {
    if (error.code === "PGRST116" || error.code === "42501") {
      throw privateAccessError();
    }
    throw new Error(`Could not load private birthday content: ${error.message}`);
  }

  if (!row?.content || !Array.isArray(row.content.memories)) {
    throw new Error("The private birthday content has an invalid or incomplete format.");
  }

  const downloads = await Promise.allSettled(
    row.content.memories.map(async (memory) => {
      const storagePath = memory?.storagePath;
      if (
        typeof storagePath !== "string" ||
        !storagePath.startsWith("photos/") ||
        storagePath.split("/").length !== 2 ||
        storagePath.includes("..")
      ) {
        throw new Error("A private photo entry has an invalid storage path.");
      }

      const { data: blob, error: downloadError } = await client.storage
        .from("birthday-private")
        .download(storagePath);

      if (downloadError || !blob) {
        if (downloadError?.message?.toLowerCase().includes("permission")) {
          throw privateAccessError();
        }
        throw new Error(
          `Could not load a private photo: ${downloadError?.message || "The file was empty."}`,
        );
      }

      return { ...memory, src: URL.createObjectURL(blob) };
    }),
  );

  const failedDownload = downloads.find((result) => result.status === "rejected");
  if (failedDownload) {
    downloads.forEach((result) => {
      if (result.status === "fulfilled" && result.value.src.startsWith("blob:")) {
        URL.revokeObjectURL(result.value.src);
      }
    });
    throw failedDownload.reason;
  }

  return {
    ...row.content,
    memories: downloads.map((result) => result.value),
  };
}

export function usesSupabaseAuth() {
  return authMode === "supabase";
}

export function usesLocalPreview() {
  return authMode === "local";
}

export async function getBirthdaySession() {
  if (usesSupabaseAuth()) {
    const client = getSupabaseClient();
    const { data, error } = await client.auth.getSession();
    if (error) {
      throw new Error(`Could not check the Google sign-in session: ${error.message}`);
    }
    if (!data.session) return null;

    return getPrivateBirthdayContent(client);
  }

  if (!usesLocalPreview()) {
    throw new Error(`Unsupported birthday authentication mode: ${authMode}`);
  }

  const response = await fetch("/api/session", {
    credentials: "same-origin",
    cache: "no-store",
  });

  if (!response.ok) {
    throw await readError(response, "Could not check the local passcode session.");
  }

  const session = await response.json();
  return session.authenticated ? session.content : null;
}

export async function signInWithGoogle() {
  const client = getSupabaseClient();
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}${window.location.pathname}`,
      queryParams: { prompt: "select_account" },
    },
  });

  if (error) {
    throw new Error(`Google sign-in could not start: ${error.message}`);
  }
}

export async function signInWithPasscode(passcode) {
  if (!usesLocalPreview()) {
    throw new Error("The passcode is only available in the localhost preview.");
  }

  const response = await fetch("/api/unlock", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ passcode }),
  });

  if (!response.ok) {
    throw await readError(response, "The passcode could not be checked.");
  }

  const content = await getBirthdaySession();
  if (!content) {
    throw new Error("The passcode was accepted, but the private session did not start.");
  }

  return content;
}
