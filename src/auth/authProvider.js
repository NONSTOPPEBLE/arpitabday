import { createClient } from "@supabase/supabase-js";

const authMode = import.meta.env.VITE_BIRTHDAY_AUTH_MODE || "local";
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
let supabaseClient;
let pendingAuthRedirectError = null;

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
    "This account is not authorized for the private birthday content. Check the allowed email and Supabase policies.",
  );
}

function getAuthRedirectError() {
  if (pendingAuthRedirectError) return pendingAuthRedirectError;

  const currentUrl = new URL(window.location.href);
  const hashParams = new URLSearchParams(currentUrl.hash.slice(1));
  const error = hashParams.get("error") || currentUrl.searchParams.get("error");
  if (!error) return null;

  const errorCode =
    hashParams.get("error_code") || currentUrl.searchParams.get("error_code");
  currentUrl.hash = "";
  ["error", "error_code", "error_description", "sb"].forEach((key) => {
    currentUrl.searchParams.delete(key);
  });
  window.history.replaceState(
    window.history.state,
    "",
    `${currentUrl.pathname}${currentUrl.search}`,
  );

  pendingAuthRedirectError =
    errorCode === "otp_expired"
      ? "That sign-in link has expired or was already used. Request a fresh one."
      : "That sign-in link could not be verified. Request a fresh one.";
  return pendingAuthRedirectError;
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
    const redirectError = getAuthRedirectError();
    if (redirectError) throw new Error(redirectError);

    const client = getSupabaseClient();
    const { data, error } = await client.auth.getSession();
    if (error) {
      throw new Error(`Could not check the sign-in session: ${error.message}`);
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

export async function signInWithEmail(email) {
  const client = getSupabaseClient();
  const normalizedEmail = email.trim().toLowerCase();
  const { data: isAllowed, error: allowlistError } = await client.rpc(
    "is_birthday_email_allowed",
    { candidate_email: normalizedEmail },
  );

  if (allowlistError) {
    throw new Error(`Could not verify sign-in access: ${allowlistError.message}`);
  }
  if (!isAllowed) {
    throw new Error("That email is not invited to this birthday surprise.");
  }

  const { error } = await client.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
      shouldCreateUser: false,
    },
  });

  if (error) {
    if (
      error.status === 429 ||
      /rate limit|security purposes/i.test(error.message)
    ) {
      throw new Error(
        "Sign-in emails are temporarily limited. Please wait a little before trying again.",
      );
    }
    throw new Error(`Could not send the sign-in link: ${error.message}`);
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
