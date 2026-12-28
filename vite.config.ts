import { svelteTesting } from '@testing-library/svelte/vite';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import devtoolsJson from 'vite-plugin-devtools-json';
import { mdsvex } from 'mdsvex';
import { JSDOM } from 'jsdom';
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import remarkFootnotes from 'remark-footnotes';
import remarkMath from 'remark-math';
import { remarkTableOfContents } from 'remark-table-of-contents';
import rehypeKatex from 'rehype-katex-svelte';
import rehypeSlug from 'rehype-slug';
import preview, {textFormatter} from 'remark-preview';

const abstractFormatter = textFormatter({ length: 2000, maxBlocks: 1 });

// Papers written in HTML have no Markdown text to preview, so read their abstract section instead.
function parseAbstract(tree: unknown, file: unknown): string {
	const source = String(file);
	const el = source.includes('id="abstract"') && JSDOM.fragment(source).querySelector('section#abstract > p');
	return el ? (el.textContent ?? '').replace(/\s+/g, ' ').trim() : abstractFormatter.parse(tree, file);
}

const svelteConfig: Parameters<typeof sveltekit>[0] = {
	preprocess: [
		vitePreprocess(),
		mdsvex({
			extensions: ['.md'],
			remarkPlugins: [
				remarkFootnotes, 
				remarkMath, 
				remarkTableOfContents,
				preview({ ...abstractFormatter, parse: parseAbstract }, {attribute: 'abstract'})
			] ,
			// @ts-expect-error rehype-katex-svelte's types predate the ones mdsvex uses
			rehypePlugins: [rehypeKatex, rehypeSlug]
		})
	],
	adapter: adapter(),
	prerender: { handleHttpError: 'warn', handleMissingId: 'warn' },
	extensions: ['.svelte', '.svx', '.md']
};

export default defineConfig({
	plugins: [tailwindcss(), sveltekit(svelteConfig), devtoolsJson()],
	ssr: {
		noExternal: ['svelte-bricks']
	},
	test: {
		projects: [
			{
				extends: './vite.config.ts',
				plugins: [svelteTesting()],
				test: {
					name: 'client',
					environment: 'jsdom',
					clearMocks: true,
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**'],
					setupFiles: ['./vitest-setup-client.ts']
				}
			},
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
