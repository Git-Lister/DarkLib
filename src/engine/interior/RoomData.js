/**
 * RoomData describes the static layout of an interior: rooms, door portals,
 * and which puzzle (if any) belongs to each room.
 */

export const ROOMS = [
  { id: 'entrance', name: 'Entrance', x: 0, z: 0, w: 10, d: 10 },
  { id: 'stacks', name: 'Stacks', x: 0, z: -15, w: 20, d: 20 },
  { id: 'registry', name: 'Registry', x: -18, z: -15, w: 14, d: 12 },
  { id: 'periodicals', name: 'Periodicals & Microfilm', x: 18, z: -15, w: 14, d: 12 },
  { id: 'av_room', name: 'Drama & AV', x: -18, z: 0, w: 14, d: 12 },
  { id: 'quiet_floor', name: 'Quiet Floor & Loans', x: 18, z: 0, w: 14, d: 12 }
];

export const DOORS = [
  { from: 'entrance', to: 'stacks', doorId: 'door-entrance-stacks' },
  { from: 'stacks', to: 'entrance', doorId: 'door-stacks-entrance' },
  { from: 'stacks', to: 'registry', doorId: 'door-stacks-registry' },
  { from: 'registry', to: 'stacks', doorId: 'door-registry-stacks' },
  { from: 'stacks', to: 'periodicals', doorId: 'door-stacks-periodicals' },
  { from: 'periodicals', to: 'stacks', doorId: 'door-periodicals-stacks' },
  { from: 'stacks', to: 'av_room', doorId: 'door-stacks-av_room' },
  { from: 'av_room', to: 'stacks', doorId: 'door-av_room-stacks' },
  { from: 'stacks', to: 'quiet_floor', doorId: 'door-stacks-quiet_floor' },
  { from: 'quiet_floor', to: 'stacks', doorId: 'door-quiet_floor-stacks' }
];

/**
 * The room ids an episode zone may target via its optional `roomId` field.
 */
export const ROOM_IDS = ROOMS.map((room) => room.id);

export default class RoomData {
  constructor() {
    this.rooms = ROOMS.map((room) => ({ ...room }));
    this.doors = DOORS.map((door) => ({ ...door }));
  }

  /**
   * Returns all rooms.
   * @returns {Array<{id: string, name: string, x: number, z: number, w: number, d: number}>}
   */
  getRooms() {
    return this.rooms;
  }

  /**
   * Returns a single room by id.
   * @param {string} roomId
   * @returns {{id: string, name: string, x: number, z: number, w: number, d: number}|undefined}
   */
  getRoomById(roomId) {
    return this.rooms.find((room) => room.id === roomId);
  }

  /**
   * Returns all door portals between rooms.
   * @returns {Array<{from: string, to: string, doorId: string}>}
   */
  getDoors() {
    return this.doors;
  }
}
