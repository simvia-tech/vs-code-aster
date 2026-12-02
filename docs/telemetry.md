# Telemetry

VS Code Aster sends a small anonymous event to Simvia when you open the mesh viewer (from a `.comm` or a MED file) or save a `.export` from the form. It helps us see which features are used. It is on by default.

Each event contains:

- a random identifier generated on first use and stored by VS Code, not tied to your identity;
- the event type (viewer opened, `.export` saved);
- the extension version;
- the editor name and version (for example `Visual Studio Code/1.101.0`);
- your time zone offset.

No file content, file name, path or personal data is sent.

To turn it off, untick `vs-code-aster.enableTelemetry`. The extension does not follow VS Code's own `telemetry.telemetryLevel` setting: use `vs-code-aster.enableTelemetry`.
