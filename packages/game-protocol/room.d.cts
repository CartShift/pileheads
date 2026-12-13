import type { Room } from "./index";
export function isRoomResponse(value:unknown,expectedCode?:string):value is Room;
