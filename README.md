# WebGL Video Shader (Next.js + ASCII Effect)

A small experiment using **WebGL** inside a **Next.js** app to apply a real-time shader effect to video.  
The project includes a simple ASCII-art fragment shader and a clean setup for handling videos, textures, and shader switching with React.

---

## Features

- Real-time video rendering through WebGL  
- Toggle between a plain and an ASCII-art shader  
- Automatic video rotation (`/0.mp4` → `/4.mp4` every 10 seconds)  
- Fully responsive fullscreen canvas  
- Safe cleanup and stable behavior under React 18 strict mode  

---

## How it works

1. The app sets up a WebGL context on a fullscreen canvas.  
2. Each frame of the HTML5 video is uploaded as a texture to the GPU.  
3. A fragment shader samples that texture and combines it with an ASCII atlas (`Ascii.png`).  
4. The shader replaces video brightness levels with corresponding ASCII symbols.  
5. A simple checkbox toggles the shader on or off in real time.

---

## Project structure

```
/public
 ├─ 0.mp4
 ├─ 1.mp4
 ├─ 2.mp4
 ├─ 3.mp4
 ├─ 4.mp4
 └─ Ascii.png

/app
 └─ page.tsx   # Main WebGL logic
```

---

## Getting started

```bash
# Clone the repository
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.  
Make sure the files `0.mp4`–`4.mp4` and `Ascii.png` are located in the `/public` folder.

---

## Controls

| Action | Description |
|--------|--------------|
| Checkbox | Toggle ASCII shader on/off |
| Auto-rotate | Switch videos every 10 seconds |
| Window resize | Canvas automatically scales to fit |

---

## Notes

- The ASCII texture should contain a grid of symbols arranged by brightness.  
- Both the video and ASCII texture are uploaded as WebGL textures (`TEXTURE0` and `TEXTURE1`).  
- The video is flipped correctly for standard coordinate orientation.

---

## License

MIT © Nils Rodenburg
