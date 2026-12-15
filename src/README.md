# How a question becomes a working interface

1. `conversation.js` and `thread.js` keep the measurement and recent context for follow-up questions.
2. `library.jsx` defines the OpenUI components. `generation.js` provides their schema to the model.
3. `gateway.js` and `stream.js` pass the generated layout to the client as it arrives. `program.js` validates the component tree before actions become available.
4. `ChatTurn.jsx` and `WorkspaceView.jsx` render each response and connect the interactive controls.
5. `downlights.js` provides catalogue records. `requirements.js` and `lighting.js` apply the rules and calculate results.
6. `room.js` calculates light quantities, spacing and beam diameter. `RoomView.jsx` and `RoomSketch.jsx` turn a generated `RoomPreview` into a rotatable room or a floor plan.

[Watch the cutout comparison take shape](https://youtu.be/LU5KICronsg?t=26) or [run the project locally](../README.md).
