# Pilot Lab · SAE J1772

An interactive AC charging demonstration built with HTML, CSS, JavaScript, SVG and Canvas. Open [index.html](index.html) directly in a browser. There is no build, package installation, backend or external asset request.

## Try it

1. Choose **Play sequence** to watch connection, charge negotiation, power transfer and release at half speed. Pause and use the step button to advance one event.
2. Choose **Reset** for a manual session. Plug the car in first. Its proximity input changes even while the station still sees +12 V on its pilot.
3. Plug in the station and start charging. Compare a 32 A supply with a 13 A cable. Press the latch and watch the car stop drawing current.
4. Select a yellow node in **Circuits** to add that measurement to the scope. Toggle channels, move the time cursor, change the timebase or freeze a capture.
5. In **Timing**, zoom into the stop sequence or select a timestamp from the event log. Resume the scope with its play button.
6. Explore ventilation, a shorted pilot, an unavailable station and a bypassed diode. Clear the condition and explicitly request power again.

## Connection choices

- **Type 2 → Type 1** starts in a worked 32 A example. The detachable station end uses IEC cable coding. The car uses J1772 latch sensing.
- **Tethered → Type 1** represents a J1772 installation with a fixed lead. There is no station socket to unplug.
- **Type 2 → Type 2** uses independent proximity resistors at both ends.

Changing topology resets the charge request. The simulation assumes an ideal resistive pilot, a 0.7 V diode, single-phase supply and a vehicle drawing the full advertised current when charging. Switching times are illustrative. See **Reference** for sources and **Timing** for selected historical SAE J1772 (2017) response limits. This is a teaching model. It omits protection, locking, digital negotiation, DC charging, component tolerances and waveform transients.

## GitHub Pages

The repository root is the static site. Publish the root of the main branch with GitHub Pages. All asset paths are relative, including when hosted under /SAE-J1772/. The empty .nojekyll file bypasses Jekyll processing.

## Development

- model.js contains the electrical calculations, event queue and example sequence.
- app.js manages the scene, scope and controls.
- details.js draws the equivalent circuits and timing chart and provides reference notes.
- style.css, logo.svg, station.svg and vehicle.svg contain the styling and illustrations.

Use Node.js 20 or later to run the model tests.

    node --test model.test.cjs
