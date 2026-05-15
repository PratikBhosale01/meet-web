import { Injectable, NgZone } from '@angular/core';
import { Subject, Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface SignalingMessage {
  type: 'offer' | 'answer' | 'ice-candidate' | 'user-joined' | 'user-left' | string;
  from?: string;
  to?: string;
  roomId?: string;
  payload?: RTCSessionDescriptionInit | RTCIceCandidateInit | any;
}

@Injectable({ providedIn: 'root' })
export class SignalingService {
  private socket: WebSocket | null = null;
  private messageSubject = new Subject<SignalingMessage>();
  private connectedSubject = new Subject<boolean>();

  message$: Observable<SignalingMessage> = this.messageSubject.asObservable();
  connected$: Observable<boolean> = this.connectedSubject.asObservable();

  private roomId = '';
  private userId = '';

  constructor(private ngZone: NgZone) {}

  connect(roomId: string, userId: string): void {
    this.roomId = roomId;
    this.userId = userId;
    const url = `${environment.wsBaseUrl}?roomId=${roomId}&userId=${userId}`;

    this.socket = new WebSocket(url);

    this.socket.onopen = () => {
      this.ngZone.run(() => this.connectedSubject.next(true));
      console.log('[SignalingService] WebSocket connected');
    };

    this.socket.onmessage = (event) => {
      try {
        const msg: SignalingMessage = JSON.parse(event.data);
        this.ngZone.run(() => this.messageSubject.next(msg));
      } catch (e) {
        console.error('[SignalingService] Failed to parse message', e);
      }
    };

    this.socket.onclose = () => {
      this.ngZone.run(() => this.connectedSubject.next(false));
      console.log('[SignalingService] WebSocket closed');
    };

    this.socket.onerror = (err) => {
      console.error('[SignalingService] WebSocket error', err);
    };
  }

  send(msg: SignalingMessage): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(msg));
    } else {
      console.warn('[SignalingService] Cannot send — socket not open');
    }
  }

  sendOffer(sdp: RTCSessionDescriptionInit, to?: string): void {
    this.send({ type: 'offer', from: this.userId, to: to ?? '', roomId: this.roomId, payload: sdp });
  }

  sendAnswer(sdp: RTCSessionDescriptionInit, to?: string): void {
    this.send({ type: 'answer', from: this.userId, to: to ?? '', roomId: this.roomId, payload: sdp });
  }

  sendIceCandidate(candidate: RTCIceCandidateInit, to?: string): void {
    this.send({ type: 'ice-candidate', from: this.userId, to: to ?? '', roomId: this.roomId, payload: candidate });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }

  get isConnected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }
}
