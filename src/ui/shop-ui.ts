import { el, holdTaps, actionBar } from './dom';
import { rarityTag } from './rarity';
import { cardArt } from './art-cards';
import { t } from '../i18n';
import { kwDesc } from './keywords';
import { getRun, makeCard, setScreen, getScreen, rerender, canAddCard } from '../state';
import { adsAvailable, showRewarded } from '../ads';
import { cardDef, getEffectiveDef } from '../content/cards';
import { relicDef } from '../content/relics';
import { synergyHintEl, announceNewSynergies } from './synergy-hint';
import { POTION_DEFS } from '../content/potions';
import { playSfx } from '../audio';
import { recordCard, recordRelic } from '../codex';
import { buildShopItems, rerollShopCards, shopVariant, addMerchantCurse, canTransform, transformChoices, applyTransform, type ShopItem, type ShopVariant } from '../run/rules';
import { SEAL_DEFS, canSeal, type SealId } from '../content/seals';
import { COMPANION_DEFS, COMPANION_TUNING, hireCompanion, type CompanionId } from '../content/companions';
import { sealBits } from './seal-ui';
import { shinyBits } from './shiny-ui';
import type { CardInstance } from '../types';
import { RELIC_SVG, POTION_SVG, ic } from './art';
import { isCurseLike } from './deck-overlay';
import { sortForRemoval } from './rest-ui';

const POTION_SELL_PRICE = 25; // 구매가의 절반 이하

let shopItems: ShopItem[] | null = null;
let lastShopKey: string | null = null;

// 산 것 되돌리기 (2026-12-09 테스터 제보: "상점에서 구매취소?") — 상점을 나가기 전까지 산 물건·카드 제거를
// 되돌려 골드를 돌려받는다. 산 카드를 그 뒤 제거 서비스로 지웠거나 산 물약을 팔았으면 되돌릴 게 없으니 버튼을 안 띄운다.
const undoers = new Map<ShopItem, { can: () => boolean; undo: () => void }>();
// 되판 물약 — 산 것처럼 상점을 나가기 전까지 되돌린다(2026-12-13 제보: 물약 판매만 누르면 끝이었다).
let soldPotions: string[] = [];
// 광고 보고 카드 새로 뽑기 (2026-12-28, 앱에서만) — 상점마다 한 번. 오늘의 도전·챌린지에는 없다.
let adReroll: 'ready' | 'loading' | 'failed' | 'used' = 'ready';

function adRerollRow(run: ReturnType<typeof getRun>, rebuild: () => void): HTMLElement | null {
  if ((!adsAvailable() && adReroll === 'ready') || run.dailyConfig || adReroll === 'used') return null;
  if (!shopItems!.some((i) => i.kind === 'card' && !i.sold)) return null;
  const btn = el('button', {
    class: 'ad-reroll-btn',
    disabled: adReroll === 'loading' ? true : undefined,
    onClick: async () => {
      if (adReroll === 'loading' || adReroll === 'used') return;
      const items = shopItems;
      adReroll = 'loading';
      rebuild();
      const ok = await showRewarded();
      if (shopItems !== items || !items) return; // 광고를 기다리는 사이 상점을 나갔다
      if (ok) {
        rerollShopCards(run, items);
        for (const i of items) if (i.kind === 'card' && i.id) recordCard(i.id);
        playSfx('upgrade');
      }
      adReroll = ok ? 'used' : 'failed';
      if (getScreen() === 'shop') rerender();
    },
  }, `📺 ${adReroll === 'loading' ? t('광고 불러오는 중...') : t('광고 보고 카드 새로 뽑기')}`);
  return el('div', { class: 'shop-ad-reroll' }, btn,
    ...(adReroll === 'failed' ? [el('div', { class: 'revive-msg' }, t('광고를 끝까지 보지 않았거나 지금은 광고가 없습니다.'))] : []));
}

function undoButton(item: ShopItem, rebuild: () => void): HTMLElement {
  const u = undoers.get(item);
  if (!u || !u.can()) return el('div', { style: { color: 'var(--muted)', fontSize: '13px' } }, t('판매 완료'));
  return el('button', {
    class: 'shop-undo',
    onClick: () => {
      const cur = undoers.get(item);
      if (!item.sold || !cur || !cur.can()) return;
      cur.undo();
      undoers.delete(item);
      item.sold = false;
      playSfx('gold');
      rebuild();
    },
  }, `↶ ${t('되돌리기')} (+${item.price})`);
}

/** 상점 진열 + 본 물건을 도감에 적는다. 진열 규칙 자체는 run/rules.ts에 있다. */
function buildShop(): ShopItem[] {
  const items = buildShopItems(getRun());
  for (const item of items) {
    if (item.kind === 'card' && item.id) recordCard(item.id);
    if (item.kind === 'relic' && item.id) recordRelic(item.id);
  }
  return items;
}

// 덱에서 카드 한 장을 고르는 서비스 — 카드 제거·인장 새기기·카드 바꾸기 (바꾸기는 고른 뒤 후보 셋 중 하나를 또 고른다)
type Picker = { mode: 'removal' | 'seal' | 'transform'; item: ShopItem; uid?: string } | null;
let scrollBeforeRemoval = 0;
let picker: Picker = null;

const VARIANT_TITLE: Record<ShopVariant, () => string> = {
  normal: () => t('상점'),
  trader: () => t('카드 교환상'),
  apothecary: () => t('물약 상인'),
  cursed: () => t('저주 상인'),
};
const VARIANT_ICON: Record<ShopVariant, string> = { normal: '', trader: '🔄', apothecary: '🧪', cursed: '🕯' };
const VARIANT_SUB: Record<ShopVariant, () => string> = {
  normal: () => '',
  trader: () => t('카드를 내면 같은 등급의 다른 카드로 바꿔 줍니다.'),
  apothecary: () => t('물약을 싸게, 많이 팝니다.'),
  cursed: () => t('레어 카드와 유물이 반값입니다. 대신 하나 살 때마다 저주 한 장이 따라옵니다. 카드 제거도 반값.'),
};

export function renderShop(): HTMLElement {
  const run = getRun();

  // 노드 ID는 런/챕터 간 반복되므로 seed+chapter 포함한 고유 키 사용
  const shopKey = `${run.seed}_${run.chapter}_${run.currentNodeId}`;
  if (!shopItems || lastShopKey !== shopKey) {
    shopItems = buildShop();
    lastShopKey = shopKey;
    undoers.clear();
    soldPotions = [];
    picker = null;
    adReroll = 'ready';
  }

  const wrapper = el('div', { class: 'reward-screen' });
  const rebuild = () => {
    holdTaps(); // 팔린 물건·물약이 빠지며 옆 것이 손가락 밑으로 밀려온다
    wrapper.innerHTML = '';
    appendShopContent(wrapper, run, rebuild);
  };
  appendShopContent(wrapper, run, rebuild);
  return wrapper;
}

function appendShopContent(wrapper: HTMLElement, run: ReturnType<typeof getRun>, rebuild: () => void): void {
  const variant = shopVariant(run);
  const shopTitle = el('h2', {});
  shopTitle.innerHTML = variant === 'normal' ? `${ic('cart')} ${t('상점')}` : `${VARIANT_ICON[variant]} ${VARIANT_TITLE[variant]()}`;
  wrapper.appendChild(shopTitle);
  if (variant !== 'normal') wrapper.appendChild(el('div', { class: `shop-variant-sub shop-${variant}` }, VARIANT_SUB[variant]()));
  const goldLabel = el('div', { class: 'shop-gold' });
  goldLabel.innerHTML = `${ic('gold')} ${t('보유 골드')}: ${run.player.gold}`;

  if (picker) {
    wrapper.appendChild(goldLabel);
    appendDeckPicker(wrapper, run, rebuild);
    return;
  }

  // Cards + Relic row
  const itemRow = el('div', { style: { display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '24px' } });
  for (const item of shopItems!) {
    if (item.kind === 'card' && item.id) {
      itemRow.appendChild(renderCardItem(item, run, rebuild));
    } else if (item.kind === 'relic' && item.id) {
      itemRow.appendChild(renderRelicItem(item, run, rebuild));
    } else if (item.kind === 'potion' && item.id) {
      itemRow.appendChild(renderPotionItem(item, run, rebuild));
    }
  }
  // 새로 뽑기는 카드 바로 밑 한 줄 — 맨 아래 두면 휴대폰에서 유물·물약을 다 지나야 보인다
  const adRow = adRerollRow(run, rebuild);
  if (adRow) itemRow.insertBefore(adRow, itemRow.children[shopItems!.filter((i) => i.kind === 'card').length] ?? null);
  wrapper.appendChild(itemRow);

  // Removal service
  const removalItem = shopItems!.find((i) => i.kind === 'removal')!;
  const canAfford = run.player.gold >= removalItem.price;
  const hasDeck = run.player.deck.length > 1; // 마지막 카드는 제거 불가 (빈 덱 방지)
  const noRemove = !!run.dailyConfig?.disableRemove; // "정화 봉인" 같은 제약은 모닥불뿐 아니라 상점에도 건다
  wrapper.appendChild(
    el(
      'div',
      { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '16px', border: '1px solid var(--border)', borderRadius: '8px', marginBottom: '24px' } },
      (() => { const d = el('div', { style: { fontWeight: 'bold' } }); d.innerHTML = `${ic('trash')} ${t('카드 제거 서비스')}`; return d; })(),
      el('div', { style: { color: 'var(--muted)', fontSize: '13px' } }, t('덱에서 카드 1장을 영구 삭제합니다.')),
      el(
        'button',
        {
          disabled: removalItem.sold || !canAfford || !hasDeck || noRemove ? true : undefined,
          ...(noRemove ? { title: t('데일리 제약: 정화 봉인') } : {}),
          onClick: () => {
            // 제거 서비스는 상점 맨 아래에 있다. 고르는 목록은 위에서부터 보여주고,
            // 고르거나 취소하고 돌아오면 원래 보던 자리로 돌려놓는다 (맨 위로 튕겼다).
            scrollBeforeRemoval = wrapper.scrollTop;
            picker = { mode: 'removal', item: removalItem };
            rebuild();
            wrapper.scrollTop = 0;
          },
        },
        noRemove ? t('정화 봉인') : removalItem.sold ? t('이용 완료') : `${removalItem.price} ${t('골드')}`,
      ),
      ...(removalItem.sold && undoers.get(removalItem)?.can() ? [undoButton(removalItem, rebuild)] : []),
    ),
  );

  // 인장 새기기 (보통 상점) · 카드 바꾸기 (교환상)
  const sealItem = shopItems!.find((i) => i.kind === 'seal');
  if (sealItem?.id) wrapper.appendChild(sealService(sealItem, run, rebuild, wrapper));
  const transforms = shopItems!.filter((i) => i.kind === 'transform');
  if (transforms.length) wrapper.appendChild(transformService(transforms, run, rebuild, wrapper));
  const compItem = shopItems!.find((i) => i.kind === 'companion');
  if (compItem?.id) wrapper.appendChild(companionService(compItem, run, rebuild));

  // 포션 되팔기 — 보유 포션을 절반 이하 가격에 판매
  if (run.player.potions.length > 0 || soldPotions.length > 0) {
    const sellRow = el('div', { style: { marginBottom: '20px', width: '90%', maxWidth: '480px' } });
    const sellLabel = el('div', { style: { color: 'var(--muted)', fontSize: '13px', marginBottom: '6px', textAlign: 'center' } });
    sellLabel.innerHTML = `${ic('gold')} ${t('물약 되팔기')} (${t('개당')} ${POTION_SELL_PRICE}${t('골드')})`;
    sellRow.appendChild(sellLabel);
    const potRow = el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } });
    run.player.potions.forEach((pid) => {
      const pdef = POTION_DEFS[pid];
      if (!pdef) return;
      potRow.appendChild(
        el('button', {
          style: { fontSize: '12px', padding: '6px 10px' },
          title: pdef.description,
          onClick: () => {
            // id 기준으로 해당 종류 1개 제거 (더블클릭 시에도 같은 종류만 안전 제거)
            const i = run.player.potions.indexOf(pid);
            if (i < 0) return;
            run.player.potions.splice(i, 1);
            run.player.gold += POTION_SELL_PRICE;
            soldPotions.push(pid);
            playSfx('gold');
            rebuild();
          },
        }, `${pdef.name} → +${POTION_SELL_PRICE}`),
      );
    });
    sellRow.appendChild(potRow);
    // 되판 물약 되돌리기 — 판 값만큼 골드가 있고 물약 칸(3)이 비어 있어야 한다
    if (soldPotions.length > 0) {
      const undoRow = el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '6px' } });
      soldPotions.forEach((pid, idx) => {
        const pdef = POTION_DEFS[pid];
        if (!pdef) return;
        const ok = run.player.potions.length < 3 && run.player.gold >= POTION_SELL_PRICE;
        undoRow.appendChild(el('button', {
          class: 'shop-undo shop-potion-unsell',
          disabled: ok ? undefined : true,
          onClick: () => {
            if (soldPotions[idx] !== pid || run.player.potions.length >= 3 || run.player.gold < POTION_SELL_PRICE) return;
            soldPotions.splice(idx, 1);
            run.player.potions.push(pid);
            run.player.gold -= POTION_SELL_PRICE;
            playSfx('potion');
            rebuild();
          },
        }, `↶ ${pdef.name} (-${POTION_SELL_PRICE})`));
      });
      sellRow.appendChild(undoRow);
    }
    wrapper.appendChild(sellRow);
  }

  // 골드와 나가기는 화면 아래에 붙인다 — 작은 폰에서 나가기가 1440px 자리(화면 두 개 아래)였고, 내려 보는 동안
  // 남은 골드도 안 보였다 (2026-12-29)
  wrapper.appendChild(actionBar(goldLabel,
    el('button', { class: 'shop-leave', onClick: () => { shopItems = null; undoers.clear(); soldPotions = []; picker = null; setScreen('map'); } }, t('상점 나가기')),
  ));
}

function renderCardItem(item: ShopItem, run: ReturnType<typeof getRun>, rebuild: () => void): HTMLElement {
  const def = cardDef(item.id!);
  const canAfford = run.player.gold >= item.price;

  const atMax = !canAddCard(run.player.deck, def.id);
  const blocked = item.sold || !canAfford || atMax;

  return el(
    'div',
    { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' } },
    el(
      'div',
      {
        class: `card ${def.type} rarity-${def.rarity} ${blocked ? 'disabled' : ''}`,
        style: { cursor: blocked ? 'default' : 'pointer' },
        onClick: () => {
          if (item.sold || run.player.gold < item.price || !canAddCard(run.player.deck, def.id)) return;
          run.player.gold -= item.price;
          const bought = makeCard(def.id);
          run.player.deck.push(bought);
          const curse = item.curse ? addMerchantCurse(run) : null;
          item.sold = true;
          undoers.set(item, {
            can: () => run.player.deck.some((c) => c.uid === bought.uid) && (!curse || run.player.deck.some((c) => c.uid === curse.uid)),
            undo: () => {
              run.player.deck.splice(run.player.deck.findIndex((c) => c.uid === bought.uid), 1);
              if (curse) run.player.deck.splice(run.player.deck.findIndex((c) => c.uid === curse.uid), 1);
              run.player.gold += item.price;
            },
          });
          playSfx('shop_buy');
          rebuild();
        },
      },
      el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
      el('div', { class: 'card-name' }, def.name),
      cardArt(def.id),
      el('div', { class: 'card-desc' }, kwDesc(def.description)),
      el('div', { class: 'card-type' }, typeLabel(def.type)),
    ),
    item.sold
      ? undoButton(item, rebuild)
      : atMax
        ? el('div', { style: { color: 'var(--bad)', fontSize: '13px' } }, t('최대 보유'))
        : (() => { const d = el('div', { style: { color: canAfford ? 'var(--accent)' : 'var(--bad)', fontWeight: 'bold' } }); d.innerHTML = `${ic('gold')} ${item.price}`; return d; })(),
    ...(item.curse && !item.sold ? [curseTag()] : []),
  );
}

/** 저주 상인 물건 밑 "+ 저주 1장" */
function curseTag(): HTMLElement {
  return el('div', { class: 'shop-curse-tag' }, `🕯 + ${t('저주 1장')}`);
}

function renderRelicItem(item: ShopItem, run: ReturnType<typeof getRun>, rebuild: () => void): HTMLElement {
  const def = relicDef(item.id!);
  const canAfford = run.player.gold >= item.price;
  const alreadyOwned = run.player.relics.includes(def.id);

  return el(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        padding: '16px',
        border: `1px solid ${item.sold || alreadyOwned ? 'var(--border)' : 'var(--accent)'}`,
        borderRadius: '8px',
        minWidth: '160px',
        opacity: item.sold ? '0.8' : alreadyOwned ? '0.5' : '1', // 산 것은 되돌리기 버튼이 보이게 덜 흐리게
      },
    },
    (() => { const ri = el('div', { style: { width: '32px', height: '32px' } }); const rs = RELIC_SVG[item.id!]; ri.innerHTML = rs || ic('gem'); return ri; })(),
    el('div', { style: { fontWeight: 'bold' } }, def.name, rarityTag(def.rarity)),
    el('div', { style: { fontSize: '12px', color: 'var(--muted)', textAlign: 'center' } }, kwDesc(def.description)),
    ...(item.sold ? [] : [synergyHintEl(def.id, run.player.relics)].filter((x): x is HTMLElement => !!x)),
    item.sold
      ? undoButton(item, rebuild)
      : alreadyOwned
      ? el('div', { style: { color: 'var(--muted)', fontSize: '13px' } }, t('이미 보유'))
      : (() => { const b = el('button', {
            disabled: !canAfford ? true : undefined,
            onClick: () => {
              if (item.sold || run.player.gold < item.price) return;
              run.player.gold -= item.price;
              const before = run.player.relics.slice();
              run.player.relics.push(def.id);
              const curse = item.curse ? addMerchantCurse(run) : null;
              playSfx('relic');
              announceNewSynergies(before, run.player.relics);
              item.sold = true;
              undoers.set(item, {
                can: () => run.player.relics.includes(def.id) && (!curse || run.player.deck.some((c) => c.uid === curse.uid)),
                undo: () => {
                  run.player.relics.splice(run.player.relics.lastIndexOf(def.id), 1);
                  if (curse) run.player.deck.splice(run.player.deck.findIndex((c) => c.uid === curse.uid), 1);
                  run.player.gold += item.price;
                },
              });
              rebuild();
            },
          }); b.innerHTML = `${ic('gold')} ${item.price}`; return b; })(),
    ...(item.curse && !item.sold && !alreadyOwned ? [curseTag()] : []),
  );
}

function renderPotionItem(item: ShopItem, run: ReturnType<typeof getRun>, rebuild: () => void): HTMLElement {
  const def = POTION_DEFS[item.id!];
  const canAfford = run.player.gold >= item.price;
  const potionsFull = run.player.potions.length >= 3;
  const blocked = item.sold || potionsFull;

  return el(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        padding: '16px',
        border: `1px solid ${blocked ? 'var(--border)' : 'var(--accent)'}`,
        borderRadius: '8px',
        minWidth: '160px',
        opacity: item.sold ? '0.8' : blocked ? '0.5' : '1',
      },
    },
    (() => { const pi = el('div', { style: { width: '28px', height: '28px' } }); const ps = POTION_SVG[item.id!]; pi.innerHTML = ps || ic('potion_small'); return pi; })(),
    el('div', { style: { fontWeight: 'bold' } }, def.name),
    el('div', { style: { fontSize: '12px', color: 'var(--muted)', textAlign: 'center' } }, kwDesc(def.description)),
    item.sold
      ? undoButton(item, rebuild)
      : potionsFull
        ? el('div', { style: { color: 'var(--muted)', fontSize: '13px' } }, t('물약 가득 (최대 3)'))
        : (() => { const b = el('button', {
              disabled: !canAfford ? true : undefined,
              onClick: () => {
                if (item.sold || run.player.potions.length >= 3 || run.player.gold < item.price) return;
                run.player.gold -= item.price;
                run.player.potions.push(def.id);
                playSfx('potion');
                item.sold = true;
                undoers.set(item, {
                  can: () => run.player.potions.includes(def.id),
                  undo: () => {
                    run.player.potions.splice(run.player.potions.lastIndexOf(def.id), 1);
                    run.player.gold += item.price;
                  },
                });
                rebuild();
              },
            }); b.innerHTML = `${ic('gold')} ${item.price}`; return b; })(),
  );
}

function sealService(item: ShopItem, run: ReturnType<typeof getRun>, rebuild: () => void, wrapper: HTMLElement): HTMLElement {
  const seal = SEAL_DEFS[item.id as SealId];
  const any = run.player.deck.some((c) => canSeal(c, seal.id, getEffectiveDef(c)));
  const canAfford = run.player.gold >= item.price;
  return el('div', { class: 'shop-service shop-seal' },
    el('div', { class: 'ss-title' }, `${seal.icon} ${t('{seal} 새기기').replace('{seal}', seal.name)}`),
    el('div', { class: 'ss-desc' }, `${t('카드 1장에 영구로')}: `, kwDesc(seal.line)),
    item.sold
      ? (undoers.get(item)?.can() ? undoButton(item, rebuild) : el('div', { style: { color: 'var(--muted)', fontSize: '13px' } }, t('이용 완료')))
      : el('button', {
          disabled: !canAfford || !any ? true : undefined,
          onClick: () => {
            scrollBeforeRemoval = wrapper.scrollTop;
            picker = { mode: 'seal', item };
            rebuild();
            wrapper.scrollTop = 0;
          },
        }, any ? `${item.price} ${t('골드')}` : t('새길 카드 없음')),
  );
}

/** 용병 고용 (content/companions.ts) — 사면 바로 함께한다. 상점을 나가기 전까지 되돌린다 */
function companionService(item: ShopItem, run: ReturnType<typeof getRun>, rebuild: () => void): HTMLElement {
  const def = COMPANION_DEFS[item.id as CompanionId];
  return el('div', { class: 'shop-service shop-companion' },
    el('div', { class: 'ss-title' }, `${def.icon} ${t('{name} 고용').replace('{name}', def.name)}`),
    el('div', { class: 'ss-desc' }, `${t('전투 {n}번 함께').replace('{n}', String(COMPANION_TUNING.fights))}: ${def.desc}`),
    item.sold
      ? (undoers.get(item)?.can() ? undoButton(item, rebuild) : el('div', { style: { color: 'var(--muted)', fontSize: '13px' } }, t('이용 완료')))
      : el('button', {
          disabled: run.player.gold < item.price ? true : undefined,
          onClick: () => {
            if (run.player.gold < item.price) return;
            const before = run.companion ? { ...run.companion } : undefined;
            run.player.gold -= item.price;
            hireCompanion(run, def.id);
            item.sold = true;
            const hired = run.companion;
            undoers.set(item, {
              can: () => run.companion === hired,
              undo: () => { run.companion = before; run.player.gold += item.price; },
            });
            playSfx('shop_buy');
            rebuild();
          },
        }, `${item.price} ${t('골드')}`),
  );
}

function transformService(items: ShopItem[], run: ReturnType<typeof getRun>, rebuild: () => void, wrapper: HTMLElement): HTMLElement {
  const any = run.player.deck.some((c) => canTransform(run, c));
  const next = items.find((i) => !i.sold);
  const undoable = items.filter((i) => i.sold && undoers.get(i)?.can());
  return el('div', { class: 'shop-service shop-transform' },
    el('div', { class: 'ss-title' }, `🔄 ${t('카드 바꾸기')} (${items.filter((i) => i.sold).length}/${items.length})`),
    el('div', { class: 'ss-desc' }, t('덱의 카드 1장을 같은 등급의 다른 카드 셋 중 하나로 바꿉니다. 강화는 따라갑니다.')),
    el('div', { class: 'ss-buttons' },
      ...(next ? [el('button', {
        disabled: run.player.gold < next.price || !any ? true : undefined,
        onClick: () => {
          scrollBeforeRemoval = wrapper.scrollTop;
          picker = { mode: 'transform', item: next };
          rebuild();
          wrapper.scrollTop = 0;
        },
      }, `${next.price} ${t('골드')}`)] : [el('div', { style: { color: 'var(--muted)', fontSize: '13px' } }, t('이용 완료'))]),
      ...undoable.map((i) => undoButton(i, rebuild)),
    ),
  );
}

/** 덱 카드 한 장 (고르기 목록) */
function pickCardEl(card: CardInstance, onClick: () => void): HTMLElement {
  const def = getEffectiveDef(card);
  const curse = isCurseLike(def.id);
  const upgraded = (card.upgraded ?? 0) >= 1;
  const upgradedPlus = (card.upgraded ?? 0) >= 2;
  return el(
    'div',
    {
      class: `card ${def.type} rarity-${def.rarity} ${curse ? 'curse' : ''} ${upgraded ? 'upgraded' : ''} ${upgradedPlus ? 'upgraded-plus' : ''} ${card.shiny ? 'shiny' : ''}`,
      style: { cursor: 'pointer' },
      onClick,
    },
    el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
    el('div', { class: 'card-name' }, def.name),
    cardArt(def.id),
    el('div', { class: 'card-desc' }, kwDesc(def.description)),
    el('div', { class: 'card-type' }, curse ? t('저주') : typeLabel(def.type)),
    ...shinyBits(card.shiny), ...sealBits(card),
  );
}

function appendDeckPicker(wrapper: HTMLElement, run: ReturnType<typeof getRun>, rebuild: () => void): void {
  const pk = picker!;
  const done = () => { picker = null; rebuild(); wrapper.scrollTop = scrollBeforeRemoval; };
  const cardRow = el('div', {
    style: { display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', maxWidth: '800px', maxHeight: '380px', overflowY: 'auto', padding: '8px' },
  });

  // 카드 바꾸기 둘째 단계 — 고른 카드 대신 받을 카드 셋
  if (pk.mode === 'transform' && pk.uid) {
    const from = run.player.deck.find((c) => c.uid === pk.uid);
    if (!from) { done(); return; }
    wrapper.appendChild(el('div', { class: 'shop-transform-from' }, `${getEffectiveDef(from).name} → ${t('무엇으로 바꿀까요?')}`));
    for (const id of transformChoices(run, from)) {
      const preview: CardInstance = { uid: '', defId: id, upgraded: (from.upgraded ?? 0) > 0 ? 1 : undefined };
      cardRow.appendChild(pickCardEl(preview, () => {
        const item = pk.item;
        if (item.sold || run.player.gold < item.price) return;
        const idx = run.player.deck.findIndex((c) => c.uid === from.uid);
        const next = applyTransform(run, from.uid, id);
        if (!next) return;
        run.player.gold -= item.price;
        recordCard(id);
        item.sold = true;
        undoers.set(item, {
          can: () => run.player.deck.some((c) => c.uid === next.uid),
          undo: () => {
            const at = run.player.deck.findIndex((c) => c.uid === next.uid);
            run.player.deck.splice(at >= 0 ? at : idx, 1, from);
            run.player.gold += item.price;
          },
        });
        playSfx('upgrade');
        done();
      }));
    }
    wrapper.appendChild(cardRow);
    wrapper.appendChild(el('div', { style: { display: 'flex', gap: '8px', marginTop: '16px', flexWrap: 'wrap', justifyContent: 'center' } },
      el('button', { onClick: () => { picker = { mode: 'transform', item: pk.item }; rebuild(); } }, t('← 다른 카드 고르기')),
      el('button', { onClick: done }, t('← 취소')),
    ));
    return;
  }

  const prompt = pk.mode === 'removal' ? t('제거할 카드를 선택하세요')
    : pk.mode === 'seal' ? `${SEAL_DEFS[pk.item.id as SealId].icon} ${t('인장을 새길 카드를 선택하세요')}`
    : t('바꿀 카드를 선택하세요');
  wrapper.appendChild(el('div', { style: { color: 'var(--muted)', marginBottom: '12px' } }, prompt));

  // 저주·상처를 맨 앞에, 저주로 그린다 — 모닥불(rest-ui)과 같게. 예전엔 덱 순서 그대로라 런 중에 받은 저주가
  // 안쪽 스크롤 맨 아래에 "방어" 카드처럼 숨어서, 상점에서는 못 지우는 줄 알았다 (2026-12-04 테스터 제보).
  const deck = pk.mode === 'removal' ? sortForRemoval(run.player.deck)
    : pk.mode === 'seal' ? run.player.deck.filter((c) => canSeal(c, pk.item.id as SealId, getEffectiveDef(c)))
    : run.player.deck.filter((c) => canTransform(run, c));
  for (const card of deck) {
    cardRow.appendChild(pickCardEl(card, () => {
      const item = pk.item;
      if (item.sold || picker !== pk || run.player.gold < item.price) return;
      const idx = run.player.deck.findIndex((c) => c.uid === card.uid);
      if (idx < 0) return;
      if (pk.mode === 'transform') { picker = { ...pk, uid: card.uid }; rebuild(); wrapper.scrollTop = 0; return; }
      run.player.gold -= item.price;
      item.sold = true;
      if (pk.mode === 'removal') {
        const [removed] = run.player.deck.splice(idx, 1);
        undoers.set(item, {
          can: () => !run.player.deck.some((c) => c.uid === removed.uid),
          undo: () => {
            run.player.deck.splice(Math.min(idx, run.player.deck.length), 0, removed);
            run.player.gold += item.price;
          },
        });
      } else {
        const seal = item.id as SealId;
        card.seal = seal;
        undoers.set(item, {
          can: () => card.seal === seal && run.player.deck.includes(card),
          undo: () => { card.seal = undefined; run.player.gold += item.price; },
        });
        playSfx('upgrade');
      }
      done();
    }));
  }

  wrapper.appendChild(cardRow);
  wrapper.appendChild(
    el('button', { style: { marginTop: '16px' }, onClick: done }, t('← 취소')),
  );
}

function typeLabel(tp: string): string {
  if (tp === 'attack') return t('공격');
  if (tp === 'skill') return t('방어');
  return t('효과');
}
