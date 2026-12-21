import type { RunState } from '../types';
import { CHAR_NAMES } from './art';
import { relicDef } from '../content/relics';
import { getEffectiveDef, cardDef } from '../content/cards';
import { CARD_ART } from './art-cards';
import { ENEMY_SVG } from './art-enemies';
import { enemyName } from '../content/enemies';
import { chronicleSummary } from '../run-chronicle';
import { isCurseLike } from './deck-overlay';
import { calcEndlessScore } from '../run/rules';
import { t } from '../i18n';

/** SVG 문자열을 그림으로 (공유 그림에 카드·적 그림을 넣는다). 못 그리면 null */
function svgImage(svg: string | undefined): Promise<HTMLImageElement | null> {
  if (!svg) return Promise.resolve(null);
  const src = svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 1500);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
  });
}

export async function drawShareCard(run: RunState, won: boolean): Promise<HTMLCanvasElement> {
  const W = 600;
  // 런 기록(가장 많이 낸 카드·가장 아팠던 적)이 있으면 그 줄만큼 길게 (2026-12-18)
  const chron = chronicleSummary(run);
  const hasHighlights = !!(chron.mostPlayed || chron.cruelest);
  const HL = hasHighlights ? 96 : 0;
  const H = 400 + HL;
  const [cardImg, enemyImg] = await Promise.all([
    svgImage(chron.mostPlayed ? CARD_ART[chron.mostPlayed.id] : undefined),
    svgImage(chron.cruelest ? ENEMY_SVG[chron.cruelest.id] : undefined),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;

  const isEndless = !!run.endless;

  // Background
  const grad = c.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#1a1416');
  grad.addColorStop(1, '#2a1f22');
  c.fillStyle = grad;
  c.fillRect(0, 0, W, H);

  // Border
  c.strokeStyle = won ? '#d4a05b' : '#c84030';
  c.lineWidth = 3;
  c.strokeRect(2, 2, W - 4, H - 4);

  // Title
  c.font = 'bold 28px system-ui, sans-serif';
  c.fillStyle = won ? '#d4a05b' : '#c84030';
  c.textAlign = 'center';
  const title = isEndless
    ? `${t('무한 던전')} · ${t('웨이브')} ${run.endless!.wave}`
    : (won ? t('승리!') : t('패배...'));
  c.fillText(title, W / 2, 48);

  // Game name
  c.font = '12px system-ui, sans-serif';
  c.fillStyle = '#8a7a82';
  c.fillText(t('덱 오브 던전'), W / 2, 68);

  // Divider
  c.strokeStyle = '#50404a';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(40, 80);
  c.lineTo(W - 40, 80);
  c.stroke();

  // Character info
  c.textAlign = 'left';
  c.font = 'bold 18px system-ui, sans-serif';
  c.fillStyle = '#e8dac8';
  const charName = CHAR_NAMES[run.characterClass] ?? run.characterClass;
  c.fillText(charName, 40, 110);

  if (run.ascension > 0) {
    // 이름 폭은 이름을 쓴 굵은 18px로 잰다 — 예전엔 14px로 바꾼 뒤에 재서 "FighterA3"처럼 겹쳤다
    const nameW = c.measureText(charName).width;
    c.font = '14px system-ui, sans-serif';
    c.fillStyle = '#d4a05b';
    c.fillText(`A${run.ascension}`, 40 + nameW + 10, 110);
  }

  // Chapter/Floor or Endless score
  c.font = '14px system-ui, sans-serif';
  c.fillStyle = '#8a7a82';
  if (isEndless) {
    const score = calcEndlessScore(run);
    c.fillText(`${t('점수')} ${score}`, 40, 134);
  } else {
    c.fillText(`${t('챕터')} ${run.chapter} · ${run.floor}${t('층')}`, 40, 134);
  }

  // Stats grid
  const stats = [
    ['HP', `${run.player.hp}/${run.player.maxHp}`],
    [t('덱'), `${run.player.deck.length}${t('장')}`],
    ['Gold', `${run.player.gold}`],
    [t('유물'), `${run.player.relics.length}${t('개')}`],
  ];

  const attacks = run.player.deck.filter(cd => { const d = getEffectiveDef(cd); return !isCurseLike(d.id) && d.type === 'attack'; }).length;
  const skills = run.player.deck.filter(cd => { const d = getEffectiveDef(cd); return !isCurseLike(d.id) && d.type === 'skill'; }).length;
  const powers = run.player.deck.filter(cd => { const d = getEffectiveDef(cd); return !isCurseLike(d.id) && d.type === 'power'; }).length;

  const combats = run.map.filter(n => n.visited && (n.kind === 'combat' || n.kind === 'elite' || n.kind === 'boss')).length;

  c.font = 'bold 14px system-ui, sans-serif';
  let sx = 40;
  const sy = 170;
  for (const [label, value] of stats) {
    c.fillStyle = '#8a7a82';
    c.fillText(label, sx, sy);
    c.fillStyle = '#e8dac8';
    c.fillText(value, sx, sy + 20);
    sx += 130;
  }

  // Deck composition + combats
  c.font = '13px system-ui, sans-serif';
  c.fillStyle = '#8a7a82';
  const shinyN = run.player.deck.filter((cd) => cd.shiny).length;
  c.fillText(`${t('공격')} ${attacks} · ${t('방어')} ${skills} · ${t('효과')} ${powers} · ${combats} ${t('전투')}${shinyN > 0 ? ` · ✦ ${t('반짝이')} ${shinyN}` : ''}`, 40, sy + 52);

  // 런 기록 — 가장 많이 낸 카드 · 가장 아팠던 적 (두 칸)
  if (hasHighlights) {
    const by = sy + 66;
    const bw = (W - 80 - 12) / 2;
    const box = (x: number, label: string, name: string, num: string, img: HTMLImageElement | null, iw: number, ih: number, color: string) => {
      c.fillStyle = '#2a2026';
      c.beginPath();
      if (c.roundRect) c.roundRect(x, by, bw, 84, 8); else c.rect(x, by, bw, 84);
      c.fill();
      c.strokeStyle = color;
      c.lineWidth = 1.5;
      c.stroke();
      if (img) c.drawImage(img, x + 10, by + (84 - ih) / 2, iw, ih);
      const tx = x + (img ? iw + 20 : 12);
      c.textAlign = 'left';
      c.font = '11px system-ui, sans-serif';
      c.fillStyle = '#8a7a82';
      c.fillText(label, tx, by + 24);
      c.font = 'bold 15px system-ui, sans-serif';
      c.fillStyle = '#e8dac8';
      let n = name;
      const maxW = x + bw - 8 - tx;
      while (n.length > 1 && c.measureText(n).width > maxW) n = n.slice(0, -1);
      c.fillText(n === name ? n : n + '…', tx, by + 46);
      c.font = 'bold 13px system-ui, sans-serif';
      c.fillStyle = color;
      c.fillText(num, tx, by + 66);
    };
    if (chron.mostPlayed) {
      box(40, t('가장 많이 낸 카드'), cardDef(chron.mostPlayed.id).name, t('{n}번').replace('{n}', String(chron.mostPlayed.n)), cardImg, 84, 42, '#d4a05b');
    }
    if (chron.cruelest) {
      box(chron.mostPlayed ? 40 + bw + 12 : 40, t('가장 아팠던 적'), enemyName(chron.cruelest.id), t('피해 {n}').replace('{n}', String(chron.cruelest.n)), enemyImg, 54, 54, '#e07070');
    }
  }
  const ry0 = sy + HL;

  // Relics
  c.strokeStyle = '#50404a';
  c.beginPath();
  c.moveTo(40, ry0 + 68);
  c.lineTo(W - 40, ry0 + 68);
  c.stroke();

  c.font = 'bold 13px system-ui, sans-serif';
  c.fillStyle = '#d4a05b';
  c.fillText(`${t('유물')} (${run.player.relics.length})`, 40, ry0 + 90);

  c.font = '12px system-ui, sans-serif';
  c.fillStyle = '#e8dac8';
  let rx = 40;
  let ry = ry0 + 110;
  for (const id of run.player.relics) {
    const def = relicDef(id);
    if (!def) continue;
    const tw = c.measureText(def.name).width + 16;
    if (rx + tw > W - 40) {
      rx = 40;
      ry += 24;
    }
    c.fillStyle = '#362a30';
    c.beginPath();
    if (c.roundRect) {
      c.roundRect(rx, ry - 14, tw, 20, 4);
    } else {
      c.rect(rx, ry - 14, tw, 20);
    }
    c.fill();
    c.fillStyle = '#e8dac8';
    c.fillText(def.name, rx + 8, ry);
    rx += tw + 6;
  }

  // Challenge seed
  c.font = '11px system-ui, sans-serif';
  c.fillStyle = '#d4a05b';
  c.textAlign = 'left';
  c.fillText(`Seed: ${run.seed}`, 40, H - 16);

  // Watermark
  c.fillStyle = '#50404a';
  c.textAlign = 'right';
  c.fillText('deck-of-dungeon.pages.dev', W - 20, H - 16);

  return canvas;
}

export async function shareRun(run: RunState, won: boolean): Promise<void> {
  const canvas = await drawShareCard(run, won);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;

  const charName = CHAR_NAMES[run.characterClass] ?? run.characterClass;
  const isEndless = !!run.endless;
  const title = isEndless
    ? `${t('무한 던전')} ${t('웨이브')} ${run.endless!.wave} · ${t('점수')} ${calcEndlessScore(run)}`
    : (won ? t('승리!') : t('패배...'));
  const loc = isEndless ? '' : ` · ${t('챕터')}${run.chapter} ${run.floor}${t('층')}`;
  const challengeUrl = `https://deck-of-dungeon.pages.dev/?seed=${run.seed}&char=${run.characterClass}&asc=${run.ascension}`;
  const text = `${title} ${charName}${loc}\n${t('같은 던전 도전')}: ${challengeUrl}\n${t('덱 오브 던전')}`;

  if (navigator.share && navigator.canShare) {
    const file = new File([blob], 'run-result.png', { type: 'image/png' });
    const shareData = { text, url: challengeUrl, files: [file] };
    if (navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch { /* user cancelled or error */ }
    }
  }

  // Fallback: copy to clipboard
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob }),
    ]);
    showCopyToast();
  } catch {
    // Final fallback: open in new tab
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

function showCopyToast(): void {
  const toast = document.createElement('div');
  toast.textContent = t('결과 이미지가 클립보드에 복사되었습니다!');
  Object.assign(toast.style, {
    position: 'fixed',
    bottom: '24px',
    left: '50%',
    transform: 'translateX(-50%)',
    background: 'var(--accent)',
    color: '#1a1416',
    padding: '8px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 'bold',
    zIndex: '2000',
    animation: 'pwa-slide-up 0.3s ease',
  });
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'pwa-slide-down 0.25s ease forwards';
    setTimeout(() => toast.remove(), 260);
  }, 2000);
}
