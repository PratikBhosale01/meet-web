import { Injectable } from '@angular/core';
import { SignalingService } from './signaling.service';
import { Subject } from 'rxjs';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

@Injectable({ providedIn: 'root' })
export class WebrtcService {
  private peers = new Map<string, RTCPeerConnection>();
  private localStream: MediaStream | null = null;

  /** Emits { peerId, stream } when a remote track arrives */
  remoteStream$ = new Subject<{ peerId: string; stream: MediaStream }>();
  /** Emits peerId when a peer disconnects */
  peerLeft$ = new Subject<string>();

  private userId = '';

  constructor(private signaling: SignalingService) {}

  /** Call once after entering a room */
  init(userId: string): void {
    this.userId = userId;
    this.signaling.message$.subscribe((msg) => this.handleSignalingMessage(msg));
  }

  /** Acquire camera/mic */
  async getLocalStream(constraints: MediaStreamConstraints = { video: true, audio: true }): Promise<MediaStream> {
    this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
    return this.localStream;
  }

  /** Initiate a call to a remote peer */
  async callPeer(peerId: string): Promise<void> {
    const pc = this.createPeer(peerId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.signaling.sendOffer(offer, peerId);
  }

  private createPeer(peerId: string): RTCPeerConnection {
    if (this.peers.has(peerId)) return this.peers.get(peerId)!;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(peerId, pc);

    // Attach local tracks
    this.localStream?.getTracks().forEach((track) => {
      pc.addTrack(track, this.localStream!);
    });

    // ICE candidates
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) {
        this.signaling.sendIceCandidate(candidate.toJSON(), peerId);
      }
    };

    // Remote stream
    const remoteStream = new MediaStream();
    pc.ontrack = ({ track }) => {
      remoteStream.addTrack(track);
      this.remoteStream$.next({ peerId, stream: remoteStream });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.peerLeft$.next(peerId);
        this.removePeer(peerId);
      }
    };

    return pc;
  }

  private async handleSignalingMessage(msg: any): Promise<void> {
    const from = msg.from as string;
    if (!from || from === this.userId) return;

    switch (msg.type) {
      case 'offer': {
        const pc = this.createPeer(from);
        await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.signaling.sendAnswer(answer, from);
        break;
      }
      case 'answer': {
        const pc = this.peers.get(from);
        if (pc) await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
        break;
      }
      case 'ice-candidate': {
        const pc = this.peers.get(from);
        if (pc && msg.payload) await pc.addIceCandidate(new RTCIceCandidate(msg.payload));
        break;
      }
      case 'user-left': {
        this.peerLeft$.next(from);
        this.removePeer(from);
        break;
      }
    }
  }

  toggleMic(): boolean {
    const track = this.localStream?.getAudioTracks()[0];
    if (track) track.enabled = !track.enabled;
    return track?.enabled ?? false;
  }

  toggleCamera(): boolean {
    const track = this.localStream?.getVideoTracks()[0];
    if (track) track.enabled = !track.enabled;
    return track?.enabled ?? false;
  }

  stopAll(): void {
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.peers.forEach((pc) => pc.close());
    this.peers.clear();
    this.localStream = null;
  }

  private removePeer(peerId: string): void {
    this.peers.get(peerId)?.close();
    this.peers.delete(peerId);
  }
}
