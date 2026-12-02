<script lang="ts">
  import { groupHierarchy, settings } from '../../lib/state';
  import Sidebar from './Sidebar.svelte';
  import TopActions from './TopActions.svelte';
  import TopToolbar from './TopToolbar.svelte';
  import ZoomWidget from '../viewer/ZoomWidget.svelte';
  import BoundingBoxLabels from '../viewer/BoundingBoxLabels.svelte';
  import DreamBackground from '../viewer/DreamBackground.svelte';
  import Popup from '../popups/Popup.svelte';
  import HelpPopup from '../popups/HelpPopup.svelte';
  import SettingsPopup from '../popups/SettingsPopup.svelte';
  import GroupsPopup from '../popups/GroupsPopup.svelte';
  import LoadingScreen from './LoadingScreen.svelte';
  import { onGroupArrowKey } from '../../lib/interaction/groupArrowKeys';

  type PopupType = 'help' | 'settings' | 'groups' | null;
  let openPopup: PopupType = $state(null);

  let hasData = $derived(Object.keys($groupHierarchy).length > 0);
</script>

<svelte:window onkeydown={onGroupArrowKey} />

{#if $settings.dreamBackground}
  <DreamBackground />
{/if}

{#if hasData}
  <Sidebar
    onOpenGroups={() => {
      openPopup = 'groups';
    }}
  />
{:else}
  <LoadingScreen />
{/if}

{#if hasData}
  <TopActions
    onOpenSettings={() => {
      openPopup = 'settings';
    }}
    onOpenHelp={() => {
      openPopup = 'help';
    }}
  />

  <TopToolbar />

  <ZoomWidget />

  <BoundingBoxLabels />
{/if}

{#if openPopup}
  <Popup
    onclose={() => {
      openPopup = null;
    }}
  >
    {#if openPopup === 'help'}
      <HelpPopup
        onclose={() => {
          openPopup = null;
        }}
      />
    {:else if openPopup === 'settings'}
      <SettingsPopup
        onclose={() => {
          openPopup = null;
        }}
      />
    {:else if openPopup === 'groups'}
      <GroupsPopup
        onclose={() => {
          openPopup = null;
        }}
      />
    {/if}
  </Popup>
{/if}
