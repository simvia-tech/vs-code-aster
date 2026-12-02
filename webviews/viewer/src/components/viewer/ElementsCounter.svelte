<script lang="ts">
  import { meshStats, settings } from '../../lib/state';
  import { frameRate, trackFrameRate } from '../../lib/interaction/frameRate';

  let stats = $derived($meshStats);

  // Count frames only while the counter is shown.
  $effect(() => {
    if ($settings.showFps && stats) {
      return trackFrameRate();
    }
  });

  function fmt(v: number): string {
    return v.toLocaleString();
  }
</script>

{#if stats}
  <div
    id="elementsCounter"
    class="absolute bottom-2 left-full ml-3 whitespace-nowrap pointer-events-none select-none text-[0.7rem] font-mono text-ui-text-secondary"
  >
    <div class="flex justify-between gap-3">
      <span>Elements</span>
      <span class="font-bold tabular-nums">{fmt(stats.elements)}</span>
    </div>
    <div class="flex justify-between gap-3">
      <span>Nodes</span>
      <span class="font-bold tabular-nums">{fmt(stats.nodes)}</span>
    </div>
    {#if $settings.showFps}
      <div class="flex justify-between gap-3">
        <span>FPS</span>
        <span class="font-bold tabular-nums">{$frameRate ?? 'idle'}</span>
      </div>
    {/if}
  </div>
{/if}
