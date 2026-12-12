/* The title is a stop before the journey map, with the original dragon and sky. */
import { html } from "../../vendor/htm-preact.js";
import { popups } from "../core/popups.js";
import { sound } from "../core/sound.js";
import { Button, IconButton } from "../ui/kit.js";
import { Dragon } from "../ui/art.js";

export function Title({ nav }) {
  const play = () => { sound.tap(); nav.go("/map"); };
  return html`<div class="screen title-screen">
    <div class="sky" aria-hidden="true"></div>
    <header class="topbar title-top">
      <${IconButton} icon="gear" label="Settings" onClick=${() => popups.open("settings")} />
    </header>
    <div class="title-hero">
      <h1 class="game-name">
        <span class="t-black-48">Bubble Burst</span>
        <span class="t-black-24">Dragon Rescue</span>
      </h1>
      <${Dragon} cls="title-dragon" />
    </div>
    <footer class="title-actions">
      <${Button} kind="primary" icon="play" wide onClick=${play}>Play</${Button}>
    </footer>
  </div>`;
}
