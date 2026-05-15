import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Room {
  roomId: string;
  hostUserId: string;
  participants?: string[];
  createdAt?: string;
}

export interface CreateRoomRequest {
  hostUserId: string;
}

export interface JoinLeaveRequest {
  userId: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private base = `${environment.apiBaseUrl}/calls`;

  constructor(private http: HttpClient) {}

  createRoom(hostUserId: string): Observable<Room> {
    const body: CreateRoomRequest = { hostUserId };
    return this.http.post<Room>(`${this.base}/rooms`, body);
  }

  joinRoom(roomId: string, userId: string): Observable<Room> {
    const body: JoinLeaveRequest = { userId };
    return this.http.post<Room>(`${this.base}/rooms/${roomId}/join`, body);
  }

  leaveRoom(roomId: string, userId: string): Observable<void> {
    const body: JoinLeaveRequest = { userId };
    return this.http.post<void>(`${this.base}/rooms/${roomId}/leave`, body);
  }

  getRoom(roomId: string): Observable<Room> {
    return this.http.get<Room>(`${this.base}/rooms/${roomId}`);
  }
}
