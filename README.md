# Pilot Lab · SAE J1772

An interactive AC charging demonstration built with HTML, CSS, JavaScript, SVG and Canvas. Open [index.html](index.html) directly in a browser. There is no build, package installation, backend or external asset request.

## Try it

1. Choose **Play sequence** to watch connection, charge negotiation, power transfer and release at half speed. Use the adjacent arrow to choose which end connects first and whether PP makes before or with CP. Pause and step through individual events.
2. Choose **Reset** for a manual session. Plug the car in first. Its proximity input changes even while the station still sees +12 V on its pilot.
3. Plug in the station and start charging. Compare a 32 A supply with a 13 A cable. Press the latch and watch the car stop drawing current.
4. Follow the signal paths across the blue EVSE, amber cable and green vehicle. Hover over, tap or tab to a component for an explanation. Try D1 to compare a charge request with a plain resistance. Press Escape or tap outside to dismiss the note. Select a coloured test point to toggle its channel on the oscilloscope. Move the time cursor, change the timebase or freeze a capture. On narrow screens, use **Full circuit** to inspect individual components.
5. Choose **Pinouts** to see the mating face of each cable end. Select CP or PP to toggle the corresponding scope trace. The Type 2 station plug and vehicle connector have mirrored layouts. Dashed positions are unused in the single-phase model.
6. Expand **Sequence timing & event log** to zoom into the stop sequence or select a timestamp from the event log. Resume the scope with its play button.
7. Explore ventilation, a shorted pilot, an unavailable station and a bypassed diode. Clear the condition and explicitly request power again.
8. Choose **Type 2 → Type 2** and play the sequence. The station locks when the car connects. The car locks just before requesting power. Stop charging to release the car end, then unplug the car to release the station end. Repeat with **Keep EVSE cable locked** enabled to hold the station plug even after the car leaves. Try a failed lock under **Test condition** to see how missing position feedback blocks charging.

## Connection choices

- **Type 2 → Type 1** starts in a worked 32 A example. The detachable station end uses IEC cable coding. The car uses J1772 latch sensing.
- **Tethered → Type 1** represents a J1772 installation with a fixed lead. There is no station socket to unplug.
- **Type 2 → Type 2** uses independent proximity resistors at both ends.
- **Tethered → Type 2** has a fixed station end. Only the vehicle reads the PP-to-PE resistor. The EVSE already knows the cable rating and caps its CP offer at the lower of that rating and its current limit. Changing the fixed cable rating compares different installations.

Both detachable examples have a through connection for CP and separate local proximity circuits. The two contact timing options are illustrative for all four cable types. When PP connects first, the model shows a 150 ms interval before CP connects. During withdrawal CP opens first. Earth and AC contact movement is grouped with PP for simplicity.

The yellow cutaways show the cable shell or Type 1 hook. The detachable station socket follows [Easee’s locking policy](https://support.easee.com/hc/en-gb/articles/4413170543633-How-do-I-use-the-cable-lock). Normally it starts locking when CP detects the vehicle in state B, stays locked through pauses and releases when vehicle CP opens. With retention enabled it locks as soon as the station plug seats and stays locked between sessions.

The Type 2 vehicle controls its own inlet pin. This example allows 250 ms for travel and 50 ms for confirmation before S2 closes. The vehicle releases its pin 140 ms after K1 opens. Actual timings and locking preferences vary by model.

Changing topology resets the charge request. The simulation assumes an ideal resistive pilot, a 0.7 V diode, single-phase supply and a vehicle drawing the full advertised current when charging. Switching times are illustrative. See **Signal reference & sources** for model notes and **Sequence timing & event log** for selected historical SAE J1772 (2017) response limits. This is a teaching model. It omits protection, digital negotiation, DC charging, component tolerances and waveform transients.

## GitHub Pages

The repository root is the static site. Publish the root of the main branch with GitHub Pages. All asset paths are relative, including when hosted under /SAE-J1772/. The empty .nojekyll file bypasses Jekyll processing.

## Development

- model.js contains the electrical calculations, event queue and example sequence.
- app.js manages the simulator, scope and controls.
- details.js draws the combined circuit, connector faces and timing chart and provides reference notes.
- style.css and logo.svg contain the styling and logo.

Use Node.js 20 or later to run the model tests.

    node --test model.test.cjs
