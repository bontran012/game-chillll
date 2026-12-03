// =============================================================================
// RAFT RACE — MAP REGISTRY (Unified metadata across engine, maps & UI)
// =============================================================================
import { CANYON_TRACK } from './canyon/CanyonTrack.js';
import { LANTERN_TRACK } from './lantern/LanternTrack.js';
import { AURORA_TRACK } from './aurora/AuroraTrack.js';

export const RAFT_MAPS = [
  {
    id: 'canyon',
    name: 'Hẻm Núi Hoàng Hôn',
    icon: '🏔️',
    badge: 'Chèo Xuồng • 3 Đại Thác • Rộng 32m',
    desc: 'Thiết kế lại hoàn toàn (~1.320m): 3 tầng đại thác đổ bọt trắng xóa, Đảo Ngọc chia nhánh, Hang Pha Lê Đuốc Lửa, Đập Cửa Xả & Rào Gỗ Phá Chắn!',
    vehicle: 'boat',
    autoSlide: false
  },
  {
    id: 'lantern',
    name: 'Lễ Hội Hoa Đăng Phố Cổ',
    icon: '🏮',
    badge: 'Chèo Xuồng • 3 Đập Đá • Rộng 34m',
    desc: 'Phố cổ đêm hội hoàn toàn mới (~1.440m): 3 Đập Thác Đá Hoa Sen, Cầu Trăng Đỏ, Chợ Nổi Chia Nhánh, Guồng Nước Phố Cổ & Cổng Rồng Pháo Hoa!',
    vehicle: 'boat',
    autoSlide: false
  },
  {
    id: 'aurora',
    name: 'Vịnh Băng Cực Quang',
    icon: '❄️',
    badge: 'Snowboard • ~2.225m',
    desc: 'Đổ đèo núi tuyết ~2.225m qua Đảo Băng chia nhánh, Xà Băng Cúi Né [S], Thanh Trượt Nhảy [W], Cầu Tuyết Lăn & Mạch Băng Phun!',
    vehicle: 'snowboard',
    autoSlide: true
  }
];

export const DEFAULT_MAP_ID = 'canyon';

const TRACKS = {
  canyon: CANYON_TRACK,
  lantern: LANTERN_TRACK,
  aurora: AURORA_TRACK
};

export function resolveMapId(mapId) {
  return RAFT_MAPS.some((m) => m.id === mapId) ? mapId : DEFAULT_MAP_ID;
}

export function getMapMeta(mapId) {
  const id = resolveMapId(mapId);
  return RAFT_MAPS.find((m) => m.id === id);
}

/** Track data (control points + width + start/finish) for a map id. */
export function getTrackData(mapId) {
  return TRACKS[resolveMapId(mapId)];
}
