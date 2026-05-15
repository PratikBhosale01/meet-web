import {
  Component, OnInit, OnDestroy, ViewChildren,
  QueryList, ElementRef, AfterViewInit, ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { ApiService } from '../../core/api.service';
import { SignalingService } from '../../core/signaling.service';
import { WebrtcService } from '../../core/webrtc.service';

interface Participant {
  userId: string;
  stream?: MediaStream;
  isLocal: boolean;
}

@Component({
  selector: 'app-room',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './room.component.html',
  styleUrls: ['./room.component.scss']
})
export class RoomComponent implements OnInit, OnDestroy, AfterViewInit {
  roomId = '';
  userId = '';
  isHost = false;

  participants: Participant[] = [];

  micOn = true;
  camOn = true;
  wsConnected = false;
  status = 'Connecting…';

  private subs = new Subscription();

  @ViewChildren('videoEl') videoEls!: QueryList<ElementRef<HTMLVideoElement>>;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: ApiService,
    private signaling: SignalingService,
    private webrtc: WebrtcService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    this.roomId = this.route.snapshot.paramMap.get('roomId') ?? '';
    this.userId = this.route.snapshot.queryParamMap.get('userId') ?? 'Guest';
    this.isHost = this.route.snapshot.queryParamMap.get('host') === 'true';

    try {
      // Get local media
      const stream = await this.webrtc.getLocalStream();
      this.addParticipant({ userId: this.userId, stream, isLocal: true });
      this.status = 'Getting room info…';

      // Verify room exists
      await this.api.getRoom(this.roomId).toPromise();
      this.status = 'Connecting to room…';

      // Init WebRTC with signaling
      this.webrtc.init(this.userId);

      // Subscribe to remote streams
      this.subs.add(
        this.webrtc.remoteStream$.subscribe(({ peerId, stream }) => {
          const existing = this.participants.find(p => p.userId === peerId);
          if (existing) {
            existing.stream = stream;
          } else {
            this.addParticipant({ userId: peerId, stream, isLocal: false });
          }
          this.cdr.detectChanges();
          this.attachStreams();
        })
      );

      this.subs.add(
        this.webrtc.peerLeft$.subscribe((peerId) => {
          this.participants = this.participants.filter(p => p.userId !== peerId);
          this.cdr.detectChanges();
        })
      );

      // Connect signaling
      this.subs.add(
        this.signaling.connected$.subscribe((connected) => {
          this.wsConnected = connected;
          this.status = connected ? 'In call' : 'Reconnecting…';
          this.cdr.detectChanges();
        })
      );

      this.subs.add(
        this.signaling.message$.subscribe((msg) => {
          if (msg.type === 'user-joined' && msg.from !== this.userId) {
            this.status = `${msg.from} joined`;
            // Initiate call to new peer (host drives offer)
            if (this.isHost) {
              this.webrtc.callPeer(msg.from!);
            }
          }
          if (msg.type === 'user-left') {
            this.status = `${msg.from} left`;
          }
        })
      );

      this.signaling.connect(this.roomId, this.userId);

    } catch (err: any) {
      this.status = 'Error: ' + (err?.message ?? 'Could not start call');
    }
  }

  ngAfterViewInit() {
    this.subs.add(
      this.videoEls.changes.subscribe(() => this.attachStreams())
    );
    this.attachStreams();
  }

  private addParticipant(p: Participant) {
    if (!this.participants.find(x => x.userId === p.userId)) {
      this.participants.push(p);
      this.cdr.detectChanges();
      setTimeout(() => this.attachStreams(), 50);
    }
  }

  private attachStreams() {
    this.videoEls?.forEach((elRef) => {
      const el = elRef.nativeElement;
      const userId = el.getAttribute('data-user');
      const participant = this.participants.find(p => p.userId === userId);
      if (participant?.stream && el.srcObject !== participant.stream) {
        el.srcObject = participant.stream;
      }
    });
  }

  toggleMic() {
    this.micOn = this.webrtc.toggleMic();
  }

  toggleCam() {
    this.camOn = this.webrtc.toggleCamera();
  }

  copyRoomId() {
    navigator.clipboard.writeText(this.roomId).then(() => {
      this.status = 'Room ID copied!';
      setTimeout(() => (this.status = 'In call'), 2000);
    });
  }

  async leaveRoom() {
    this.webrtc.stopAll();
    this.signaling.disconnect();
    try {
      await this.api.leaveRoom(this.roomId, this.userId).toPromise();
    } catch {}
    this.router.navigate(['/']);
  }

  trackByUser(_: number, p: Participant) { return p.userId; }

  ngOnDestroy() {
    this.subs.unsubscribe();
    this.webrtc.stopAll();
    this.signaling.disconnect();
  }
}
