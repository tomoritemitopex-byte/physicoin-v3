<script lang="ts">
  import { onMount } from "svelte";
  import shader from "./scene.wgsl?raw";
  import { page } from "$app/stores";
  import { routePhase } from "./phase";

  let canvas: HTMLCanvasElement;
  let ready = false;
  let fallbackOnly = false;

  onMount(() => {
    let disposed = false;
    let raf = 0;
    let device: any = null;
    let context: any = null;
    let pipeline: any = null;
    let bindGroup: any = null;
    let uniformBuffer: any = null;
    const uniforms = new Float32Array(8);

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = reduceQuery.matches;

    let pointerX = 0;
    let pointerY = 0;
    let targetX = 0;
    let targetY = 0;
    let phase = routePhase(window.location.pathname);
    let targetPhase = phase;
    let scroll = 0;
    let width = 1;
    let height = 1;
    let dpr = 1;

    const unsub = page.subscribe(($p) => {
      targetPhase = routePhase($p.url.pathname);
    });

    function writeUniforms(time: number, energy = 1) {
      uniforms[0] = width;
      uniforms[1] = height;
      uniforms[2] = time;
      uniforms[3] = phase;
      uniforms[4] = pointerX;
      uniforms[5] = pointerY;
      uniforms[6] = scroll;
      uniforms[7] = energy;
      if (device && uniformBuffer) {
        device.queue.writeBuffer(uniformBuffer, 0, uniforms.buffer, uniforms.byteOffset, 32);
      }
    }

    function draw(time: number, energy = 1) {
      if (!device || !context || !pipeline || !bindGroup) return;
      writeUniforms(time, energy);
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: context.getCurrentTexture().createView(),
            clearValue: { r: 0.008, g: 0.016, b: 0.031, a: 1 },
            loadOp: "clear",
            storeOp: "store",
          },
        ],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
    }

    function fit() {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      // Protect low-power devices: cap total pixels near 2.2M.
      const raw = w * h * dpr * dpr;
      if (raw > 2_200_000) dpr *= Math.sqrt(2_200_000 / raw);
      width = Math.max(1, Math.round(w * dpr));
      height = Math.max(1, Math.round(h * dpr));
      if (!canvas) return;
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      if (reduced) draw(12.0, 0.9);
    }

    async function initGpu() {
      const gpu = (navigator as any).gpu;
      if (!gpu) {
        fallbackOnly = true;
        return;
      }
      try {
        const adapter = await gpu.requestAdapter({ powerPreference: "low-power" });
        if (!adapter) {
          fallbackOnly = true;
          return;
        }
        device = await adapter.requestDevice();
        context = canvas.getContext("webgpu");
        if (!context) {
          fallbackOnly = true;
          return;
        }
        const format = gpu.getPreferredCanvasFormat();
        context.configure({ device, format, alphaMode: "opaque" });

        const module = device.createShaderModule({ code: shader });
        pipeline = device.createRenderPipeline({
          layout: "auto",
          vertex: { module, entryPoint: "vs" },
          fragment: {
            module,
            entryPoint: "fs",
            targets: [
              {
                format,
                blend: {
                  color: { srcFactor: "one", dstFactor: "zero", operation: "add" },
                  alpha: { srcFactor: "one", dstFactor: "zero", operation: "add" },
                },
              },
            ],
          },
          primitive: { topology: "triangle-list" },
        });

        uniformBuffer = device.createBuffer({
          size: 32,
          usage: 0x40 | 0x8, // UNIFORM | COPY_DST
        });
        bindGroup = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
        });

        if (device.lost) {
          device.lost.then(() => {
            if (!disposed) {
              fallbackOnly = true;
              ready = false;
            }
          });
        }

        ready = true;
        fit();
        if (reduced) draw(12.0, 0.9);
      } catch {
        fallbackOnly = true;
        ready = false;
      }
    }

    function onPointer(e: PointerEvent) {
      targetX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      targetY = 1 - (e.clientY / Math.max(1, window.innerHeight)) * 2;
    }
    function onScroll() {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scroll = Math.min(1, Math.max(0, window.scrollY / max));
    }
    function onMotionChange() {
      reduced = reduceQuery.matches;
      if (reduced) draw(12.0, 0.9);
    }

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", fit);
    reduceQuery.addEventListener?.("change", onMotionChange);

    initGpu();

    let lastFrame = 0;
    let accum = 0;
    const start = performance.now();

    function loop(now: number) {
      if (disposed) return;
      raf = requestAnimationFrame(loop);
      if (document.hidden || reduced || !ready) return;

      const delta = Math.min(100, now - lastFrame || 16);
      lastFrame = now;
      accum += delta;
      if (accum < 33) return; // ~30fps ceiling
      accum = 0;

      pointerX += (targetX - pointerX) * 0.035;
      pointerY += (targetY - pointerY) * 0.035;
      phase += (targetPhase - phase) * 0.025;
      const t = (now - start) / 1000;
      draw(t, 1);
    }
    raf = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      unsub();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", fit);
      reduceQuery.removeEventListener?.("change", onMotionChange);
      try {
        device?.destroy?.();
      } catch {}
    };
  });
</script>

<div class="scene-stage" aria-hidden="true">
  <div class="scene-fallback" class:scene-fallback--only={fallbackOnly}>
    <div class="fallback-glow fallback-glow--a"></div>
    <div class="fallback-glow fallback-glow--b"></div>
    <div class="fallback-orbit fallback-orbit--a"></div>
    <div class="fallback-orbit fallback-orbit--b"></div>
    <div class="fallback-floor"></div>
  </div>
  <canvas bind:this={canvas} class="scene-canvas" class:scene-canvas--on={ready}></canvas>
  <div class="scene-vignette"></div>
</div>
