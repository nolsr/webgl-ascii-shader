'use client';

import Head from 'next/head';
import { JSX, useEffect, useRef, useState } from 'react';

type ShaderProgramRefs = {
  program: WebGLProgram | null;
  vertexShader: WebGLShader | null;
  fragmentShader: WebGLShader | null;
};

interface GlobalWebGLResources {
  glContext: WebGLRenderingContext | null;
  positionBuffer: WebGLBuffer | null;
  textureCoordBuffer: WebGLBuffer | null;
  texture: WebGLTexture | null;        // Video-Textur (TEXTURE0)
  secondTexture: WebGLTexture | null;  // ASCII-Atlas (TEXTURE1)
  canvas: HTMLCanvasElement | null;
  video: HTMLVideoElement | null;
  videoReady: boolean;
  cleanup: () => void;
  animationFrameId?: number;
}

declare global {
  interface Window { webGLResources?: GlobalWebGLResources; }
}

export default function Home(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const programRef = useRef<ShaderProgramRefs>({
    program: null, vertexShader: null, fragmentShader: null,
  });

  const [useShader, setUseShader] = useState<boolean>(true);

  const [currentVideoIndex, setCurrentVideoIndex] = useState<number>(0);
  const [currentVideo, setCurrentVideo] = useState<string>('/0.mp4');

  // React 18 Strict-Mode Doppel-Mount guard
  const initializedRef = useRef(false);

  // Initial-Setup: GL-Kontext, Buffers, Texturen, ASCII-Atlas, Events
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    window.webGLResources = {
      glContext: null, positionBuffer: null, textureCoordBuffer: null,
      texture: null, secondTexture: null, canvas: null, video: null,
      videoReady: false, cleanup: () => { },
    };

    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    // Video-Element vorbereiten (Autoplay-Policies)
    video.muted = true;
    (video as any).playsInline = true;
    video.setAttribute('crossorigin', 'anonymous');

    const gl =
      canvas.getContext('webgl', {
        alpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      }) ?? undefined;

    if (!gl) {
      console.error('WebGL not supported (context creation failed)');
      return;
    }

    const resizeCanvas = (): void => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // Fullscreen-Quad (2D)
    const positions = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const textureCoords = new Float32Array([
      0, 0, 1, 0, 0, 1, 1, 1
    ]);

    const positionBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

    const textureCoordBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, textureCoordBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, textureCoords, gl.STATIC_DRAW);

    const videoTexture = gl.createTexture()!;
    const asciiTexture = gl.createTexture()!;

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, asciiTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA,
      1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255])
    );

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = '/Ascii.png';
    image.onload = () => {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, asciiTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    };
    image.onerror = (e) => console.error('Ascii.png konnte nicht geladen werden', e);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, videoTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA,
      1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255])
    );

    // Video-Events
    let videoReady = false;
    const handleVideoReady = (): void => {
      videoReady = true;
      if (window.webGLResources) window.webGLResources.videoReady = true;
      video.play().catch(() => { });
    };
    const handleVideoError = (e: Event): void => console.error('Video error:', e);

    video.addEventListener('canplay', handleVideoReady);
    video.addEventListener('loadeddata', handleVideoReady); // fallback
    video.addEventListener('error', handleVideoError);

    window.webGLResources = {
      glContext: gl,
      positionBuffer,
      textureCoordBuffer,
      texture: videoTexture,
      secondTexture: asciiTexture,
      canvas,
      video,
      videoReady,
      cleanup: () => { },
    };

    // Cleanup
    const cleanup = (): void => {
      window.removeEventListener('resize', resizeCanvas);
      video.removeEventListener('canplay', handleVideoReady);
      video.removeEventListener('loadeddata', handleVideoReady);
      video.removeEventListener('error', handleVideoError);

      if (window.webGLResources?.animationFrameId) {
        cancelAnimationFrame(window.webGLResources.animationFrameId);
      }

      if (programRef.current.program) gl.deleteProgram(programRef.current.program);
      if (programRef.current.vertexShader) gl.deleteShader(programRef.current.vertexShader);
      if (programRef.current.fragmentShader) gl.deleteShader(programRef.current.fragmentShader);

      gl.deleteBuffer(positionBuffer);
      gl.deleteBuffer(textureCoordBuffer);
      gl.deleteTexture(videoTexture);
      gl.deleteTexture(asciiTexture);
    };
    window.webGLResources.cleanup = cleanup;

    return () => {
      cleanup();
      initializedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const res = window.webGLResources;
    if (!res?.glContext || !res.canvas || !res.video) return;

    const gl = res.glContext;
    const canvas = res.canvas;
    const video = res.video;

    if (programRef.current.program) gl.deleteProgram(programRef.current.program);
    if (programRef.current.vertexShader) gl.deleteShader(programRef.current.vertexShader);
    if (programRef.current.fragmentShader) gl.deleteShader(programRef.current.fragmentShader);

    const vertexShaderSource = `
      attribute vec2 aVertexPosition;
      attribute vec2 aTextureCoord;
      varying vec2 vTextureCoord;
      void main() {
        gl_Position = vec4(aVertexPosition, 0.0, 1.0);
        vTextureCoord = aTextureCoord;
      }
    `;

    const asciiArtShader = `
      precision mediump float;
      varying vec2 vTextureCoord;
      uniform sampler2D uSampler;       // Video (TEXTURE0)
      uniform sampler2D uAsciiTexture;  // Atlas (TEXTURE1)
      uniform vec2 uResolution;

      void main() {
        const float factor = 8.0;
        float quantization = 10.0;

        // Bildschirmpixelkoordinaten
        vec2 pixelCoord = vTextureCoord * uResolution;
        vec2 cellCoord = floor(pixelCoord / factor);
        vec2 localCoord = mod(pixelCoord, factor) / factor;

        // Mittelpunkt der Zelle (für Video-Abtastung)
        vec2 cellCenter = (cellCoord + vec2(0.5)) / (uResolution / factor);
        vec4 cellColor = texture2D(uSampler, cellCenter);

        // Helligkeit -> Spalte im Atlas
        float luminance = dot(cellColor.rgb, vec3(0.299, 0.587, 0.114));
        float qLum = floor(luminance * quantization) / quantization;

        // Atlas-Abtastung: NICHT flippen -> y = localCoord.y
        vec2 asciiCoord = vec2(qLum + localCoord.x / quantization, localCoord.y);
        vec4 asciiColor = 1.0 - texture2D(uAsciiTexture, asciiCoord);

        gl_FragColor = asciiColor * cellColor;
      }
    `;

    const unshaded = `
      precision mediump float;
      varying vec2 vTextureCoord;
      uniform sampler2D uSampler;
      uniform vec2 uResolution;
      void main() {
        gl_FragColor = texture2D(uSampler, vTextureCoord);
      }
    `;

    const fragmentShaderSource = useShader ? asciiArtShader : unshaded;

    const compileShader = (ctx: WebGLRenderingContext, source: string, type: number) => {
      const shader = ctx.createShader(type)!;
      ctx.shaderSource(shader, source);
      ctx.compileShader(shader);
      if (!ctx.getShaderParameter(shader, ctx.COMPILE_STATUS)) {
        const info = ctx.getShaderInfoLog(shader);
        ctx.deleteShader(shader);
        throw new Error(`Could not compile shader: ${info}`);
      }
      return shader;
    };

    try {
      const vertexShader = compileShader(gl, vertexShaderSource, gl.VERTEX_SHADER);
      const fragmentShader = compileShader(gl, fragmentShaderSource, gl.FRAGMENT_SHADER);
      const program = gl.createProgram()!;
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const info = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error(`WebGL program failed to link: ${info}`);
      }

      programRef.current = { program, vertexShader, fragmentShader };
      gl.useProgram(program);

      // Attribute
      const positionAttributeLocation = gl.getAttribLocation(program, 'aVertexPosition');
      gl.bindBuffer(gl.ARRAY_BUFFER, res.positionBuffer!);
      gl.enableVertexAttribArray(positionAttributeLocation);
      gl.vertexAttribPointer(positionAttributeLocation, 2, gl.FLOAT, false, 0, 0);

      const textureCoordAttributeLocation = gl.getAttribLocation(program, 'aTextureCoord');
      gl.bindBuffer(gl.ARRAY_BUFFER, res.textureCoordBuffer!);
      gl.enableVertexAttribArray(textureCoordAttributeLocation);
      gl.vertexAttribPointer(textureCoordAttributeLocation, 2, gl.FLOAT, false, 0, 0);

      // Uniforms
      const samplerUniformLocation = gl.getUniformLocation(program, 'uSampler');
      if (samplerUniformLocation) gl.uniform1i(samplerUniformLocation, 0);

      const resolutionUniformLocation = gl.getUniformLocation(program, 'uResolution');

      if (useShader) {
        const secondTextureUniformLocation = gl.getUniformLocation(program, 'uAsciiTexture');
        if (secondTextureUniformLocation) gl.uniform1i(secondTextureUniformLocation, 1);
      }

      if (res.animationFrameId) cancelAnimationFrame(res.animationFrameId);

      const render = (): void => {
        if (resolutionUniformLocation) {
          gl.uniform2f(resolutionUniformLocation, canvas.width, canvas.height);
        }

        if (res.videoReady && video.readyState >= 2) {
          gl.activeTexture(gl.TEXTURE0);
          if (res.texture) {
            gl.bindTexture(gl.TEXTURE_2D, res.texture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
          }
        }

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        res.animationFrameId = requestAnimationFrame(render);
      };
      render();

      return () => {
        if (res.animationFrameId) cancelAnimationFrame(res.animationFrameId);
      };
    } catch (e) {
      console.error('WebGL setup error:', e);
    }
  }, [useShader]);

  useEffect(() => {
    const id = setInterval(() => {
      setCurrentVideoIndex(i => (i >= 4 ? 0 : i + 1));
    }, 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setCurrentVideo(`/${currentVideoIndex}.mp4`);
  }, [currentVideoIndex]);

  useEffect(() => {
    const v = videoRef.current;
    const r = window.webGLResources;
    if (!v || !r) return;

    r.videoReady = false;
    v.setAttribute('crossorigin', 'anonymous');
    v.src = currentVideo;
    v.load();
    v.play().catch(() => { });
  }, [currentVideo]);

  return (
    <div>
      <Head>
        <title>Video with Shader Effect</title>
        <meta name="description" content="Next.js app with WebGL shader effect applied to video" />
      </Head>

      <main>
        {/* verstecktes <video> als Quelle */}
        <video
          ref={videoRef}
          style={{ display: 'none' }}
          loop
          muted
          playsInline
          autoPlay
          crossOrigin="anonymous"
          src={currentVideo}
        />

        {/* WebGL-Canvas */}
        <canvas
          ref={canvasRef}
          style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: -1 }}
        />

        {/* UI / Toggle */}
        <div style={{ position: 'relative', padding: '2rem', color: 'white', fontFamily: 'sans-serif', minHeight: '100vh' }}>
          <label style={{ cursor: 'pointer', userSelect: 'none' }}>
            <input
              style={{ marginRight: 8 }}
              type="checkbox"
              checked={useShader}
              onChange={() => setUseShader(v => !v)}
            />
            ASCII-Shader an/aus
          </label>
          <div style={{ marginTop: 12, opacity: 0.8 }}>
            Aktuelles Video: <code>{currentVideoIndex}</code>
          </div>
        </div>
      </main>
    </div>
  );
}
