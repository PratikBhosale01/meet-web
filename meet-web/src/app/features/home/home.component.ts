import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';

type Mode = 'landing' | 'create' | 'join';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss']
})
export class HomeComponent {
  mode: Mode = 'landing';

  userId = '';
  roomId = '';

  loading = false;
  error = '';

  constructor(private api: ApiService, private router: Router) {}

  setMode(m: Mode) {
    this.mode = m;
    this.error = '';
  }

  createRoom() {
    if (!this.userId.trim()) { this.error = 'Please enter a display name.'; return; }
    this.loading = true;
    this.error = '';
    this.api.createRoom(this.userId.trim()).subscribe({
      next: (room) => {
        this.loading = false;
        this.router.navigate(['/room', room.roomId], {
          queryParams: { userId: this.userId.trim(), host: 'true' }
        });
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.error?.message || 'Failed to create room. Is the backend running?';
      }
    });
  }

  joinRoom() {
    if (!this.userId.trim()) { this.error = 'Please enter a display name.'; return; }
    if (!this.roomId.trim()) { this.error = 'Please enter a room code.'; return; }
    this.loading = true;
    this.error = '';
    this.api.joinRoom(this.roomId.trim(), this.userId.trim()).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/room', this.roomId.trim()], {
          queryParams: { userId: this.userId.trim() }
        });
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.error?.message || 'Room not found or could not join.';
      }
    });
  }
}
