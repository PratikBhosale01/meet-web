# MeetWeb — Angular Frontend

Real-time video calling frontend built with Angular 17, WebRTC, and WebSocket signaling.

---

## Prerequisites

- **Node.js** v18+
- **Angular CLI** v17: `npm install -g @angular/cli`
- **Backend** running at `http://localhost:8091`

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
ng serve

# 3. Open in browser
# → http://localhost:4200
```

---

## Project Structure

```
src/app/
├── core/
│   ├── api.service.ts          # REST calls (create/join/leave/get room)
│   ├── signaling.service.ts    # WebSocket signaling
│   └── webrtc.service.ts       # RTCPeerConnection management
├── features/
│   ├── home/
│   │   ├── home.component.ts   # Landing page (create or join)
│   │   ├── home.component.html
│   │   └── home.component.scss
│   └── room/
│       ├── room.component.ts   # Video call room
│       ├── room.component.html
│       └── room.component.scss
├── app.component.ts
├── app.config.ts
└── app.routes.ts
```

---

## API Config

Edit `src/environments/environment.ts`:

```ts
export const environment = {
  apiBaseUrl: 'http://localhost:8091/api',
  wsBaseUrl:  'ws://localhost:8091/ws/signaling'
};
```

---

## Backend CORS

Add this to your Spring Boot backend so Angular (`:4200`) can reach `:8091`:

```java
// Option A — Global (WebMvcConfigurer)
@Configuration
public class CorsConfig implements WebMvcConfigurer {
  @Override
  public void addCorsMappings(CorsRegistry registry) {
    registry.addMapping("/api/**")
      .allowedOrigins("http://localhost:4200")
      .allowedMethods("GET","POST","PUT","DELETE","OPTIONS");
  }
}

// Option B — Per-controller
@CrossOrigin(origins = "http://localhost:4200")
@RestController
@RequestMapping("/api/calls")
public class CallsController { ... }
```

---

## Features

- **Home page** — create a new room (host) or join with a room code
- **Room page** — local + remote video tiles, auto-scaling grid layout
- **Mic / Camera toggle** — mute/unmute without disconnecting
- **WebRTC** — peer-to-peer via `RTCPeerConnection` with Google STUN
- **WebSocket signaling** — offer / answer / ICE candidate flow
- **Graceful leave** — calls `POST /rooms/{id}/leave` and cleans up streams

---

## Flow

1. Host clicks **New Room** → `POST /api/calls/rooms` → navigates to `/room/{id}`
2. Guest clicks **Join Room** → `POST /api/calls/rooms/{id}/join` → navigates to `/room/{id}`
3. Both connect WebSocket at `ws://localhost:8091/ws/signaling?roomId=...&userId=...`
4. Host receives `user-joined` signal → sends WebRTC **offer**
5. Guest receives offer → sends **answer**
6. ICE candidates exchanged → peer-to-peer video established
7. Either party clicks **Leave** → `POST /api/calls/rooms/{id}/leave` → cleanup
