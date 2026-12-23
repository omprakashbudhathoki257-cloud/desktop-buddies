# Desktop Buddies
Status: source only. The .exe files have not been built or tested.

## Get the .exe
A. On your PC: install Node.js LTS (nodejs.org), unzip, double-click BUILD.bat. The files appear in `dist`.
B. No installs: create a GitHub repository, upload everything (including the `.github` folder), open Actions > Build Windows app, then download the DesktopBuddies artifact.

The app is unsigned, so Windows SmartScreen may warn you (More info > Run anyway).

## Test checklist
Add a transparent PNG and a GIF; drag; scroll to resize; click and drag the snowman; open a browser and check they stay on top;
quit from the tray and reopen to check positions; try Ctrl+Alt+B and Ctrl+Alt+H; try a second monitor.

Note: exclusive-fullscreen games can cover the objects. Use borderless windowed mode.
