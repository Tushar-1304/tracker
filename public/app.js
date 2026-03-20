let map;
let marker;
let circle;
let watchId = null;

function getOrCreateSessionId() {
  let sessionId = sessionStorage.getItem("session_id");

  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem("session_id", sessionId);
  }

  return sessionId;
}

const sessionId = getOrCreateSessionId();

function setStatus(text) {
  document.getElementById("status").textContent = text;
}

function updateDetails(coords) {
  document.getElementById("lat").textContent = coords.latitude ?? "-";
  document.getElementById("lng").textContent = coords.longitude ?? "-";
  document.getElementById("accuracy").textContent =
    coords.accuracy != null ? `${coords.accuracy} m` : "-";
  document.getElementById("altitude").textContent =
    coords.altitude != null ? coords.altitude : "-";
  document.getElementById("heading").textContent =
    coords.heading != null ? coords.heading : "-";
  document.getElementById("speed").textContent =
    coords.speed != null ? coords.speed : "-";
}

function renderLocation(coords) {
  const latlng = [coords.latitude, coords.longitude];

  if (!marker) {
    marker = L.marker(latlng).addTo(map);
    circle = L.circle(latlng, {
      radius: coords.accuracy || 0
    }).addTo(map);
  } else {
    marker.setLatLng(latlng);
    circle.setLatLng(latlng);
    circle.setRadius(coords.accuracy || 0);
  }

  map.setView(latlng, 16);
}

async function sendLocation(coords, displayName) {
  const response = await fetch("/api/location", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      sessionId,
      displayName,
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy: coords.accuracy,
      altitude: coords.altitude,
      heading: coords.heading,
      speed: coords.speed
    })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Failed to save location");
  }

  return response.json();
}

function startTracking() {
  const displayName = document.getElementById("displayName").value.trim();

  if (!displayName || displayName.length < 2) {
    alert("Please enter a valid name first.");
    document.getElementById("displayName").focus();
    return;
  }

  if (!navigator.geolocation) {
    alert("Geolocation is not supported in this browser.");
    return;
  }

  setStatus("Requesting location permission...");

  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
  }

  watchId = navigator.geolocation.watchPosition(
    async (position) => {
      try {
        const coords = position.coords;
        updateDetails(coords);
        renderLocation(coords);
        await sendLocation(coords, displayName);
        setStatus("Location shared successfully");
      } catch (error) {
        console.error(error);
        setStatus("Failed to save location");
      }
    },
    (error) => {
      console.error(error);
      setStatus("Location denied or unavailable");
      alert("Location permission denied or unavailable.");
    },
    {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15000
    }
  );
}

function init() {
  map = L.map("map").setView([20.5937, 78.9629], 5);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  document.getElementById("visitorId").textContent = sessionId;
  document.getElementById("shareBtn").addEventListener("click", startTracking);
}

init();