import { Component, signal, Inject, OnDestroy, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';

/**
 * Root application component.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})

/**
 * App component class.
 */
export class App implements OnDestroy {
  protected readonly title = signal('frontend');

  // Indicates whether the Google Identity SDK has been initialized.
  protected googleInitialized = false;
  // Holds the interval id when polling for the GSI script to load so we can clear it.
  private initInterval: ReturnType<typeof setInterval> | null = null;
  private readonly isBrowser: boolean;

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    this.isBrowser = isPlatformBrowser(this.platformId);
    // Only initialize GSI on the browser.
    if (this.isBrowser) {
      this.initGoogleIdentity();
    }
  }

  // Initialize Google Identity Services. Replace the CLIENT_ID placeholder below with your actual client ID.
  private initGoogleIdentity() {
    // Extra guard: ensure we are in the browser. The constructor already checks this, but keep a safeguard.
    if (!this.isBrowser || typeof window === 'undefined') {
      return;
    }

    // If the global `google` object is available (script loaded), initialize immediately; otherwise wait for load.
    const onLoad = () => {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore: `google` injected by gsi script
      if (typeof window !== 'undefined' && (window as any).google && (window as any).google.accounts) {
        // Note: do not call `google.accounts.id.initialize` here to avoid duplicate initialization.
        // The dedicated AuthComponent (login page) will initialize with the proper client ID and callback.
        // Here we only mark that the SDK is available so UI components can render buttons safely.
        this.googleInitialized = true;
      }
    };

    // Guarded access to `window` so SSR won't throw.
    if (typeof window !== 'undefined' && (window as any).google && (window as any).google.accounts) {
      onLoad();
      return;
    }

    // Wait a short time for the script to load if it hasn't yet.
    // The script tag in index.html uses async defer; this poll is a small, safe fallback.
    const maxAttempts = 20;
    let attempts = 0;
    // Store the interval id on the instance so it can be cleared in ngOnDestroy during SSR teardown.
    this.initInterval = setInterval(() => {
      attempts++;
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      if (typeof window !== 'undefined' && (window as any).google && (window as any).google.accounts) {
        if (this.initInterval) {
          clearInterval(this.initInterval as unknown as number);
          this.initInterval = null;
        }
        onLoad();
      } else if (attempts >= maxAttempts) {
        if (this.initInterval) {
          clearInterval(this.initInterval as unknown as number);
          this.initInterval = null;
        }
        console.warn('Google Identity SDK failed to load in time.');
      }
    }, 200);
  }

  // Called when Google returns a credential response.
  private handleCredentialResponse(response: any) {
    // The response contains a JWT credential in response.credential.
    // You can send this to your backend to verify and create a session.
    console.log('Google credential response:', response);

    // Example: extract the credential and log or forward to API
    const credential = response?.credential;
    if (credential) {
      // TODO: send the credential to the backend for verification / sign-in
      console.log('Received credential (JWT):', credential);
    }
  }

  // Button handler for requesting one-tap prompt or credential.
  protected onGoogleSignInClick() {
    if (!this.googleInitialized) {
      console.warn('Google Identity not initialized yet.');
      return;
    }

    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    if (typeof window !== 'undefined' && (window as any).google && (window as any).google.accounts && (window as any).google.accounts.id) {
      (window as any).google.accounts.id.prompt();
    } else {
      console.warn('Google SDK not available at prompt time.');
    }
  }

  ngOnDestroy(): void {
    // Clear the interval if component is destroyed before GSI loads.
    if (this.initInterval) {
      clearInterval(this.initInterval as unknown as number);
      this.initInterval = null;
    }
  }
}
