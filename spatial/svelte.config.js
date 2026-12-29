import adapterNode from "@sveltejs/adapter-node";
import adapterVercel from "@sveltejs/adapter-vercel";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

const onVercel = !!process.env.VERCEL;

export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: onVercel ? adapterVercel() : adapterNode(),
  },
};
