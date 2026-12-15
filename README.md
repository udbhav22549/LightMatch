# LightMatch · Lighting replacement finder

Will a replacement downlight fit the hole already in your ceiling? In this three-model demo, one alternative needs 5 mm more space. The other has a 150 mm family reference and gives 11.8% less light than the original. LightMatch helps a dealer and customer decide which trade-offs are worth checking with an electrician.

[**Watch the original cutout walkthrough**](https://youtu.be/LU5KICronsg) · [See OpenUI draw the cutouts](https://youtu.be/LU5KICronsg?t=26)

![LightMatch showing a 12 × 14 ft living room with four Wipro lights and the controls for angle, quantity and brightness](room-preview.jpg)

Built for the [Burn The Chat Application track](https://www.burnthechat.com/). Ask about fit, compare the cutouts, then preview the lights in a room or estimate monthly electricity costs. OpenUI generates the interface for each question. LightMatch uses the catalogue and your inputs to calculate the numbers.

## Try it in 30 seconds

Download [LightMatch - Sample.html](https://github.com/udbhav22549/LightMatch/raw/refs/heads/main/LightMatch%20-%20Sample.html) and open it in a modern browser. The standalone sample uses local OpenUI layouts. Follow the setup below for live generation.

**Preview a room.** Ask “How many Wipro lights for a 12 × 14 ft living room? Show it in 3D.” At the default 150 lux, the estimate is four Wipro lights, five Philips or four SERO. Choose a brand, drag to rotate the room, or select **Plan** for an overhead view. Try a narrower beam, add or remove a light, then choose **Auto** to return to the estimate.

**Check a replacement.** Choose **Try a 150 mm example**, then **Allow ±12% for Philips**. Select **Shortlist Philips** to download a note for your electrician. To check another opening, start a new chat and select **Check my ceiling size**.

## Room lighting estimates

Enter width and length in feet or metres. You can add the ceiling height as a third dimension. Try “Show my 12 × 10 × 9 ft bedroom with four Philips downlights.” The room menu also supports a living room and an empty room. Adjust the room size, brand or target to update the automatic count. The electricity calculator carries over the selected quantity.

**Soft** uses 100 lux, **Everyday** uses 150 lux and **Bright** uses 300 lux. The slider accepts 50–500 lux. These are adjustable examples for downlights supplying all the ambient light. See the [Energy Saving Trust lighting guide](https://www.energysavingtrust.org.uk/sites/default/files/reports/EST%20Lighting%20Guide%20-%20the%20Right%20Light.pdf#page=14) for context.

LightMatch divides the desired lumens (target lux × floor area in m²) by usable lumens per fixture (catalogue lumens × 0.60 utilisation × 0.80 maintenance) and rounds up. These are shared planning assumptions. We do not have model-specific utilisation tables. See the [Eaton lighting design guide](https://www.eaton.com/content/dam/eaton/products/lighting-and-controls/mains-lighting/general-lighting/resources/mains-lighting-design-guide.pdf#page=5) for the lumen method.

The sketch illustrates spread with an assumed 48° beam and a default ceiling height of 2.8 m. Changing the angle or height affects the drawing only. The floor diameter is `2 × ceiling height × tan(beam angle / 2)`. Actual light distribution depends on fixture optics, placement and room finishes. Verify dimensions and suitability before installation.

## Run locally

On Windows with Node.js 22.12 or later, double-click **Start LightMatch.cmd**. It installs missing dependencies, builds the app and opens a local preview. Leave the window open. Connect a key before launching for live generation. No key is included in this package.


Use Node.js 22.12 or newer. Install dependencies with `npm ci`, start Vite with `npm run dev` and open the printed local address. Run the regression suite with `npm test`. Run `npm run build` followed by `npm run preview` to rehearse the production bundle with the local server.

Start with a blank prompt. Type a question and press Enter or the arrow to submit. Shift+Enter adds a line. Each message gets its own OpenUI reply in a scrollable conversation. Try “hi”, then select a suggestion or type a question. Stop a response with the square button and use **Try again** to resend it. **New chat** clears the conversation, measurements and preferences while keeping your shortlist. A saved comparison only opens on request.

**Sample mode** works without credentials. Offline requests select sample OpenUI Lang locally from simple text cues. They use the same renderer and controls as live responses. Run `npm run sample` to regenerate the standalone HTML after code changes.

**Live generation** uses [OpenUI Gateway](https://www.openui.com/docs/gateway/authentication).

1. On Windows, double-click `Connect OpenUI.cmd` and sign in. It runs `npx @openuidev/cli@latest generate-api-key --file .env.local` in the app folder. Alternatively, create an inference API key in the [Thesys Console](https://console.thesys.dev/keys). Create `.env.local` from `.env.example` if missing. Set `THESYS_API_KEY` in that local file only. Keep the key out of chat, client code, source control and recordings.
2. The default `THESYS_MODEL` is `google/gemini-3.5-flash-free`. Check the [Gateway model list](https://www.openui.com/cloud/gateway/models) for availability and quotas. Free model prompts may be used for training. Use sample requests without private customer details.
3. Restart Vite and refresh. The **How it works** button appears when a key is configured. Gateway quotas can still apply. **Send message** sends the prompt, model ID, up to six prior questions, the previous layout and current measurements, controls and energy inputs to the server and OpenUI Gateway. History stays in browser memory until refresh or New chat. The shortlist is saved locally. **OpenUI live** confirms a model response passed layout validation. OpenUI composes individual checks, verdicts, ranked charts, editable cost estimates and optional comparisons. Serving static files alone supports sample mode only.

## Reading a reply

LightMatch shows the main decision or comparison first. Use **Adjust checks** for measurements and brightness tolerance. Extra charts, specifications or diagrams are available inline when the model includes them. The **Compare lights** section appears when OpenUI includes a full fixture comparison. The OpenUI code inspector is off by default.

The display logic in `src/focus.js` groups the generated components by purpose, keeps related visuals together and collapses supporting details. The original model response stays intact. The renderer in `src/WorkspaceView.jsx` shares measurement and preference state between the visible result and its controls.

## Inspect a reply

Open **How it works** or the OpenUI status beside the information icon, enable **Show OpenUI code under replies**, then expand **View OpenUI code** beneath a completed answer to inspect the gateway model ID and original OpenUI Lang, with transport framing removed. The client verifies that the source resolves to the same validated program as the rendered components. Editing local controls leaves that source unchanged. **View local layout** identifies saved comparisons and offline samples. A failed live request can offer **Continue with sample layouts**. This requires a click and labels subsequent responses. Use **New chat** to return to live mode.

Try “What will fit in my ceiling?” without a measurement. Enter the diameter in the generated field or reply “150” when prompted. Ask “Only show the cutout sketches now.” Then request “Put the Philips power beside the SERO colour temperature.” Compare the code and controls across the replies.

Product data comes from `src/downlights.js`. `src/parts.js` resolves IDs and field keys for display. `src/Parts.jsx` renders the small tools. The model cannot set wattage, diameter, IP rating, brightness or a compatibility result through these props. Generated choices remain suggestions. Check the criteria selected and the Philips family cutout caveat before acting.

## Requirements and trade-offs

Ask “Keep my 150 mm opening, match colour and stay within 10% brightness”. The default checks cover the measured opening, the original 4000 K colour temperature and a maximum 10% absolute difference in rated lumens. The optional checks require strictly lower wattage or an identical IP rating. Use the slider or arrow keys to change the allowed difference. The app evaluates exact values before rounding for display. Unchecked rows show context and do not count toward the score.

Live follow-ups can change the controls. Current values carry over when you add a panel. Scroll up to review earlier answers. Editing an older comparison uses its controls for the next question. Use **Reset** in the editor for defaults or **Clear** in another view to remove the constraints. A new question can set a different selection. A single explicit ceiling opening in mm, cm or inches fills the editable measurement in millimetres. For example, 6 inches becomes 152.4 mm and does not pass a 150 mm check. Ambiguous sizes require review. The shortlist requires both a measured cutout match and compliance with every selected rule. Restoring the saved comparison also restores its rules.

## Original replacement walkthrough

1. Start on **Which light will fit?** Open **View original light** to show why the 174 mm rim and 150 mm opening are different.
2. Choose **Try a 150 mm example**. Neither alternative meets both constraints. Philips has 11.8% lower rated output. SERO needs a 155 mm cutout.
3. Choose **Allow ±12% for Philips**. Save the candidate, show the verification note and close it.
4. Ask **Only show the cutout sketches now.** Open **OpenUI live**, enable **Show OpenUI code under replies**, close the dialog and expand **View OpenUI code**.
5. Ask **What will 8 lights cost for 6 hours a day at ₹9 per kWh? Show monthly electricity costs only.** Change the quantity to four. The estimated Philips saving falls from ₹51.84 to ₹25.92 per 30 days.
6. End on **Shortlist**. The exact Philips cutout needs confirmation for order code 919515812855. Both alternatives are IP20 versus the original IP44. No purchase or installation is approved by the app.

## How it works

- OpenUI selects a `RoomPreview` component for room questions. `src/room.js` interprets measurements and computes quantities from the catalogue. `src/RoomView.jsx` and `src/RoomSketch.jsx` render the controls, beam geometry, 3D projection and floor plan. The model cannot supply its own lamp output or calculated quantity.

- `src/main.jsx` owns the transcript, fixed composer and live request. `src/ChatTurn.jsx` renders an independent OpenUI reply per message. `src/thread.js` picks the comparison and recent questions to send with each follow-up. Opening a saved comparison is an explicit local action. New chat cancels generation and clears the session.
- `src/conversation.js` carries editable values and recent questions. A clear new size or percentage can update the prior measurement or tolerance. Use explicit units for reliable changes.
- `src/library.jsx` registers the components. The CLI exports their schema to `src/openui.spec.json`. Regenerate it with `npx @openuidev/cli@latest generate src/library.jsx --spec --out src/openui.spec.json` after changing component props.
- `src/generation.js` builds the system prompt from the schema. The model writes an OpenUI Lang tree for each turn. It can compose columns and stacks of drawings, individual metrics, notices, measurement inputs and clarifying choices. An explicit drawings-only request restricts the available tools while the model selects products, order and layout. `src/Generated.jsx` and `src/Answers.jsx` render those controls. Suggestions only send a request when clicked.
- `vite.config.js` serves the local endpoint. It sends the previous layout as an assistant message. `src/gateway.js` consumes OpenUI Gateway events. The server sends newline-delimited preview and completion events to `src/stream.js`. For a fit decision, LightMatch validates that the requested checks and a verdict are present. A size-only follow-up preserves the previous criteria. The free model can retry once after a rejected layout. An interruption leaves the previous workspace intact.
- `src/program.js` uses the official OpenUI parser to resolve references against the schema. Only literal, allowed components reach the renderer. Previews are read-only and omit verdicts and follow-up actions until final validation. No arbitrary code or model-provided purchase links run.
- `src/requirements.js` and `src/lighting.js` calculate outcomes from catalogue data and explicit customer inputs. The AI controls presentation. Prices and stock are unavailable. This is a single-reference demo, with a local sample fallback when no key is present.
- `src/comparison.jsx` draws the common-scale SVG diagrams and interactive output bars. The fixture artwork in `src/fixtures.png` consists of AI-generated illustrations. Exact model appearance, dimensions and real installed light distribution cannot be inferred from the illustrations.
- `src/lighting.js` checks colour, output, wattage and IP independently of fixture shape. Each new category needs verified product data, fit rules, views and supported model codes. Only the round downlight demo is enabled.
- `src/downlights.js` holds all specifications and source links. The app compares the typed diameter with nominal cutouts using exact equality. The shortlist stores a single measurement snapshot locally. A new save replaces it.
- `room.test.js`, `finder.test.js` and `conversation.test.js` check room sizing, automatic counts, follow-up state, streaming, matching, validation, stored snapshots, unsupported codes, sample requests and the API with mocked gateway responses. The tests use no real credentials.
- `src/summary.js` checks the saved product and opening again before composing a note. `src/Shortlist.jsx` lets the customer copy or download it. Nothing is shared automatically.

## Evidence and limits

| Product | Nominal cutout | Rated output | IP rating |
| --- | ---: | ---: | --- |
| [Wipro D541540](https://indersonsindia.com/wp-content/uploads/2025/04/Wipro-LED-Consumer-Catalogue-Apr2025_compressed_watermark-1.pdf#page=64) | 150 mm | 1,360 lm | IP44 |
| [Philips DN296B, order 919515812855](https://www.signify.com/en-in/prof/indoor-luminaires/downlights/philips-greenperform-sleek/919515812855_EU/product) | 150 mm family reference | 1,200 lm | IP20 |
| [SERO SIVB 15R N](https://seroindustries.com/vibe-round.html) | 155 mm | 1,425 lm | IP20 |

All three list 4000 K. The [shared Philips drawing](https://www.signify.com/api/assets/v1/file/Signify/content/919515812855_EU.en_IN.PROF.FP/DN296B_LED12S_4000_PSU_WH.pdf#page=2) includes two cutouts. The [family table](https://5.imimg.com/data5/SELLER/Doc/2025/11/563971477/ZL/BE/FT/92662136/greenperform-sleek-g2-upgrade-1-1.pdf#page=2) maps DN296B to 150 mm. Confirm the precise order code before purchase. The demo does not infer tolerances, current availability or prices. Verify the required IP rating, mounting, clearance and electrical suitability separately.
