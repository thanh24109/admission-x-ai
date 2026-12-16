/**
 * Google Identity Services ("Sign in with Google"): loads Google's script once and draws its
 * button. Google requires its own rendered button; the ID token it returns is checked by the API
 * (POST /auth/google), never here.
 */

const SCRIPT_URL = "https://accounts.google.com/gsi/client?hl=vi";

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    ux_mode: "popup";
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
  }
}

let loading: Promise<GoogleAccountsId> | null = null;

function loadGoogleIdentity(): Promise<GoogleAccountsId> {
  loading ??= new Promise<GoogleAccountsId>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    const fail = () => {
      loading = null; // allow another try on the next visit of the page
      script.remove();
      reject(new Error("Google Identity Services did not load"));
    };
    script.onload = () => {
      const api = window.google?.accounts?.id;
      if (api) resolve(api);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

/** Draws the button into `parent`; `onCredential` receives the ID token after each sign-in. */
export async function renderGoogleButton(
  parent: HTMLElement,
  clientId: string,
  onCredential: (credential: string) => void
): Promise<void> {
  const api = await loadGoogleIdentity();
  if (!parent.isConnected) return;
  api.initialize({
    client_id: clientId,
    ux_mode: "popup",
    callback: (response) => {
      if (response.credential) onCredential(response.credential);
    },
  });
  parent.replaceChildren();
  api.renderButton(parent, {
    type: "standard",
    theme: "outline",
    size: "large",
    text: "signin_with",
    shape: "rectangular",
    logo_alignment: "center",
    locale: "vi",
    // Google accepts 200–400 px.
    width: Math.min(400, Math.max(200, Math.floor(parent.clientWidth))),
  });
}
