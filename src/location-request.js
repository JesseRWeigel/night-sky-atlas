// The browser may respond after the user changes the observing location.
export function createLocationRequest({ getGeolocation, showMessage, apply }) {
  let generation = 0;
  return {
    invalidate() {
      generation += 1;
      showMessage("");
    },
    request() {
      const token = ++generation;
      const fail = (error) => {
        if (token === generation) showMessage(`Location unavailable: ${error?.message || "Try entering coordinates manually."}`);
      };

      let geolocation;
      try {
        geolocation = getGeolocation();
      } catch (error) {
        fail(error);
        return;
      }
      if (!geolocation) {
        showMessage("This browser does not provide geolocation.");
        return;
      }

      showMessage("Requesting your location…");
      try {
        geolocation.getCurrentPosition(({ coords }) => {
          if (token !== generation) return;
          apply(coords.latitude, coords.longitude);
          showMessage(`Location accurate to about ${Math.round(coords.accuracy)} m.`);
        }, fail, { enableHighAccuracy: true, timeout: 12000 });
      } catch (error) {
        fail(error);
      }
    },
  };
}

export function wireManualCoordinates({ latitudeInput, longitudeInput, invalidateDevice, showMessage, apply }) {
  const coordinate = (input) => input.value.trim() ? Number(input.value) : NaN;
  const commit = () => {
    const latitude = coordinate(latitudeInput);
    const longitude = coordinate(longitudeInput);
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      showMessage("Enter a latitude from −90 to 90 and longitude from −180 to 180.");
      return;
    }
    apply(latitude, longitude);
    showMessage("Custom coordinates applied.");
  };
  for (const input of [latitudeInput, longitudeInput]) {
    input.addEventListener("input", invalidateDevice);
    input.addEventListener("change", commit);
  }
}
