"use client";

import { FormEvent, useEffect, useState } from"react";
import { API_BASE_URL } from "@/shared/constants/api-urls";

type LocationUpdate = {
  id: number | string;
  latitude: string | null;
  longitude: string | null;
  accuracy_meters: string | null;
  capture_status: string;
  created_at: string;
};

type LocationData = {
  consented: boolean;
  locations: LocationUpdate[];
};

type ApiEnvelope<T> = {
  data?: T;
  detail?: string;
  error?: { message?: string };
};

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function getApiBaseUrl() {
  return API_BASE_URL.replace(/\/$/, "");
}

async function readResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok) {
    throw new ApiError(
      payload.detail ?? payload.error?.message ?? `Request failed (${response.status}).`,
      response.status,
    );
  }
  if (payload.data === undefined) {
    throw new Error("The server returned an invalid response.");
  }
  return payload.data;
}

async function getCsrfToken() {
  const response = await fetch(`${getApiBaseUrl()}/auth/csrf`, {
    credentials:"include",
  });
  const payload = await readResponse<{ csrf_token: string }>(response);
  return payload.csrf_token;
}

async function postJson<T>(path: string, data: unknown): Promise<T> {
  const csrfToken = await getCsrfToken();
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method:"POST",
    credentials:"include",
    headers: {
     "Content-Type":"application/json",
     "X-CSRFToken": csrfToken,
    },
    body: JSON.stringify(data),
  });
  return readResponse<T>(response);
}

async function getLocations(): Promise<LocationData> {
  const response = await fetch(`${getApiBaseUrl()}/account/locations`, {
    credentials:"include",
  });
  return readResponse<LocationData>(response);
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message :"The request could not be completed.";
}

export default function LocationSharing() {
  const [view, setView] = useState<"loading" |"signed-out" |"ready" |"error">("loading");
  const [consented, setConsented] = useState(false);
  const [locations, setLocations] = useState<LocationUpdate[]>([]);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    getLocations()
      .then((data) => {
        if (!active) return;
        setConsented(data.consented);
        setLocations(data.locations);
        setView("ready");
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && (cause.status === 401 || cause.status === 403)) {
          setView("signed-out");
          return;
        }
        setError(getErrorMessage(cause));
        setView("error");
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setError("");
    setMessage("");
    try {
      await postJson("/auth/login", { identifier, password });
      const data = await getLocations();
      setConsented(data.consented);
      setLocations(data.locations);
      setPassword("");
      setView("ready");
    } catch (cause: unknown) {
      setError(getErrorMessage(cause));
    } finally {
      setWorking(false);
    }
  }

  async function updateConsent(nextConsent: boolean) {
    setWorking(true);
    setError("");
    setMessage("");
    try {
      const data = await postJson<{ consented: boolean }>(
       "/account/location-consent",
        { consented: nextConsent },
      );
      setConsented(data.consented);
      const history = await getLocations();
      setLocations(history.locations);
      setMessage(data.consented
        ?"Location sharing is enabled. Location is captured after consent during login or when you request an update."
        :"Location sharing is off. Saved coordinates were cleared; login timestamps remain.");
    } catch (cause: unknown) {
      if (cause instanceof ApiError && cause.status === 401) {
        setView("signed-out");
      }
      setError(getErrorMessage(cause));
    } finally {
      setWorking(false);
    }
  }

  async function updateLocation() {
    setWorking(true);
    setError("");
    setMessage("");
    try {
      if (!navigator.geolocation) {
        throw new Error("Location services are not available in this browser.");
      }
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 15000,
        });
      });
      const data = await postJson<{ location: LocationUpdate }>(
       "/account/locations",
        {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy_meters: position.coords.accuracy,
        },
      );
      setLocations((existing) => [data.location, ...existing].slice(0, 5));
      setMessage("Your location was updated. Only the five most recent updates are kept.");
    } catch (cause: unknown) {
      if (cause instanceof ApiError && cause.status === 401) {
        setView("signed-out");
      }
      setError(getErrorMessage(cause));
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="location-card" aria-labelledby="location-heading">
      <div className="location-card__header">
        <p className="eyebrow">Privacy-first location updates</p>
        <h2 id="location-heading">Share your device location</h2>
        <p>
        Location is requested only after consent. We keep up to five recent login
        and update events; declining or revoking consent never retains coordinates.
        </p>
      </div>

      {view ==="loading" && <p role="status">Checking your account…</p>}

      {view ==="signed-out" && (
        <form className="location-login" onSubmit={handleLogin}>
          <p>Sign in with your ZayroFinder user account to manage location sharing.</p>
          <label>
            Email or username
            <input
              autoComplete="username"
              onChange={(event) => setIdentifier(event.target.value)}
              required
              value={identifier}
            />
          </label>
          <label>
            Password
            <input
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          <button disabled={working} type="submit">
            {working ?"Signing in…" :"Sign in"}
          </button>
        </form>
      )}

      {view ==="ready" && (
        <div className="location-controls">
          <p className="consent-status">
            Sharing is <strong>{consented ?"on" :"off"}</strong>.
          </p>
          {consented ? (
            <>
              <button disabled={working} onClick={updateLocation} type="button">
                {working ?"Updating…" :"Update my location now"}
              </button>
              <button
                className="button-secondary"
                disabled={working}
                onClick={() => updateConsent(false)}
                type="button"
              >
                Turn off and clear coordinates
              </button>
            </>
          ) : (
            <button disabled={working} onClick={() => updateConsent(true)} type="button">
              {working ?"Saving…" :"I consent — enable location updates"}
            </button>
          )}

          {locations.length > 0 && (
            <div className="location-history">
              <h3>Recent updates ({locations.length}/5)</h3>
              <ol>
                {locations.map((location) => (
                  <li key={location.id}>
                    <time dateTime={location.created_at}>
                      {new Date(location.created_at).toLocaleString()}
                    </time>
                    <span>
                      {location.latitude !== null && location.longitude !== null
                        ? `${location.latitude}, ${location.longitude}`
                        : `Not captured (${location.capture_status.toLowerCase().replaceAll("_","")})`}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {view ==="error" && (
        <p className="location-error" role="alert">
          {error}
        </p>
      )}
      {error && view !=="error" && (
        <p className="location-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="location-message" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
