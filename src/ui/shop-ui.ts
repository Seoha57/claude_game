import { el, holdTaps } from './dom';
import { rarityTag } from './rarity';
import { cardArt } from './art-cards';
import { t } from '../i18n';
import { kwDesc } from './keywords';
import { getRun, makeCard, setScreen, canAddCard } from '../state';
import { cardDef, getEffectiveDef } from '../content/cards';
import { relicDef } from '../content/relics';
import { synergyHintEl, announceNewSynergies } from './synergy-hint';
import { POTION_DEFS } from '../content/potions';
import { playSfx } from '../audio';
import { recordCard, recordRelic } from '../codex';
import { buildShopItems, type ShopItem } from '../run/rules';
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

type RemovalState = 'none' | 'picking';
let scrollBeforeRemoval = 0;
let removalState: RemovalState = 'none';

export function renderShop(): HTMLElement {
  const run = getRun();

  // 노드 ID는 런/챕터 간 반복되므로 seed+chapter 포함한 고유 키 사용
  const shopKey = `${run.seed}_${run.chapter}_${run.currentNodeId}`;
  if (!shopItems || lastShopKey !== shopKey) {
    shopItems = buildShop();
    lastShopKey = shopKey;
    undoers.clear();
    soldPotions = [];
    removalState = 'none';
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
  const shopTitle = el('h2', {});
  shopTitle.innerHTML = `${ic('cart')} ${t('상점')}`;
  wrapper.appendChild(shopTitle);
  const goldLabel = el('div', { style: { color: 'var(--accent)', marginBottom: '8px' } });
  goldLabel.innerHTML = `${ic('gold')} ${t('보유 골드')}: ${run.player.gold}`;
  wrapper.appendChild(goldLabel);

  if (removalState === 'picking') {
    appendRemovalPicker(wrapper, run, rebuild);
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
            removalState = 'picking';
            rebuild();
            wrapper.scrollTop = 0;
          },
        },
        noRemove ? t('정화 봉인') : removalItem.sold ? t('이용 완료') : `${removalItem.price} ${t('골드')}`,
      ),
      ...(removalItem.sold && undoers.get(removalItem)?.can() ? [undoButton(removalItem, rebuild)] : []),
    ),
  );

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

  wrapper.appendChild(
    el('button', { onClick: () => { shopItems = null; undoers.clear(); soldPotions = []; setScreen('map'); } }, t('상점 나가기')),
  );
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
          item.sold = true;
          undoers.set(item, {
            can: () => run.player.deck.some((c) => c.uid === bought.uid),
            undo: () => {
              run.player.deck.splice(run.player.deck.findIndex((c) => c.uid === bought.uid), 1);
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
  );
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
              playSfx('relic');
              announceNewSynergies(before, run.player.relics);
              item.sold = true;
              undoers.set(item, {
                can: () => run.player.relics.includes(def.id),
                undo: () => {
                  run.player.relics.splice(run.player.relics.lastIndexOf(def.id), 1);
                  run.player.gold += item.price;
                },
              });
              rebuild();
            },
          }); b.innerHTML = `${ic('gold')} ${item.price}`; return b; })(),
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

function appendRemovalPicker(wrapper: HTMLElement, run: ReturnType<typeof getRun>, rebuild: () => void): void {
  wrapper.appendChild(
    el('div', { style: { color: 'var(--muted)', marginBottom: '12px' } }, t('제거할 카드를 선택하세요')),
  );

  const cardRow = el('div', {
    style: { display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', maxWidth: '800px', maxHeight: '380px', overflowY: 'auto', padding: '8px' },
  });

  // 저주·상처를 맨 앞에, 저주로 그린다 — 모닥불(rest-ui)과 같게. 예전엔 덱 순서 그대로라 런 중에 받은 저주가
  // 안쪽 스크롤 맨 아래에 "방어" 카드처럼 숨어서, 상점에서는 못 지우는 줄 알았다 (2026-12-04 테스터 제보).
  for (const card of sortForRemoval(run.player.deck)) {
    const def = getEffectiveDef(card);
    const curse = isCurseLike(def.id);
    const upgraded = (card.upgraded ?? 0) >= 1;
    const upgradedPlus = (card.upgraded ?? 0) >= 2;
    cardRow.appendChild(
      el(
        'div',
        {
          class: `card ${def.type} rarity-${def.rarity} ${curse ? 'curse' : ''} ${upgraded ? 'upgraded' : ''} ${upgradedPlus ? 'upgraded-plus' : ''} ${card.shiny ? 'shiny' : ''}`,
          style: { cursor: 'pointer' },
          onClick: () => {
            const removal = shopItems!.find((i) => i.kind === 'removal')!;
            if (removal.sold || removalState !== 'picking') return;
            const idx = run.player.deck.findIndex((c) => c.uid === card.uid);
            if (idx < 0) return;
            if (run.player.gold < removal.price) return;
            run.player.gold -= removal.price;
            const [removed] = run.player.deck.splice(idx, 1);
            removal.sold = true;
            undoers.set(removal, {
              can: () => !run.player.deck.some((c) => c.uid === removed.uid),
              undo: () => {
                run.player.deck.splice(Math.min(idx, run.player.deck.length), 0, removed);
                run.player.gold += removal.price;
              },
            });
            removalState = 'none';
            rebuild();
            wrapper.scrollTop = scrollBeforeRemoval;
          },
        },
        el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
        el('div', { class: 'card-name' }, def.name),
        cardArt(def.id),
        el('div', { class: 'card-desc' }, kwDesc(def.description)),
        el('div', { class: 'card-type' }, curse ? t('저주') : typeLabel(def.type)),
      ),
    );
  }

  wrapper.appendChild(cardRow);
  wrapper.appendChild(
    el('button', { style: { marginTop: '16px' }, onClick: () => { removalState = 'none'; rebuild(); wrapper.scrollTop = scrollBeforeRemoval; } }, t('← 취소')),
  );
}

function typeLabel(tp: string): string {
  if (tp === 'attack') return t('공격');
  if (tp === 'skill') return t('방어');
  return t('효과');
}
