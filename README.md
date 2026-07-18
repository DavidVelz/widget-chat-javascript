# ChatWidget SDK

Widget de chat instalable en cualquier página web con 2 líneas de código.
Se conecta a un backend NestJS vía WebSocket (Socket.IO).

## Instalación

Añade esto antes de `</body>` en cualquier página web:

```html
<script>
  window.ChatWidgetConfig = {
    serverUrl:   'https://tu-servidor.com',   // URL de tu backend NestJS
    companyName: 'Mi Empresa',
    greeting:    '¡Hola! ¿En qué te ayudamos?',
    color:       '#075E54',
    position:    'right',
    avatarEmoji: '🏢',
  };
</script>
<script src="https://tu-cdn.com/chat-widget.js" async></script>
```

Eso es todo. El widget aparece automáticamente.

## Opciones de configuración

| Opción        | Tipo     | Default           | Descripción                          |
|---------------|----------|-------------------|--------------------------------------|
| `serverUrl`   | string   | `localhost:3000`  | URL del backend NestJS               |
| `companyName` | string   | `'Soporte'`       | Nombre en la cabecera del chat       |
| `tagline`     | string   | `''`              | Subtítulo de la cabecera             |
| `greeting`    | string   | `'¡Hola!...'`    | Primer mensaje automático del bot    |
| `color`       | string   | `'#075E54'`       | Color del header y botón de envío    |
| `colorLight`  | string   | `'#25D366'`       | Color del botón flotante             |
| `position`    | string   | `'right'`         | `'right'` o `'left'`                 |
| `avatarEmoji` | string   | `'💬'`            | Emoji/icono del avatar               |
| `zIndex`      | number   | `999999`          | z-index del widget                   |

## API pública

Después de cargar el script, puedes controlar el widget desde JavaScript:

```javascript
ChatWidget.open();           // Abrir el chat
ChatWidget.close();          // Cerrar el chat
ChatWidget.send('Hola');     // Enviar un mensaje programáticamente
```

Ejemplos de uso:
```javascript
// Abrir el chat cuando el usuario lleva 30s en la página
setTimeout(() => ChatWidget.open(), 30000);

// Enviar mensaje al hacer clic en un botón
document.querySelector('#btn-soporte').addEventListener('click', () => {
  ChatWidget.send('Necesito ayuda con mi pedido');
});

// Abrir el chat cuando el usuario mueve el mouse fuera (exit intent)
document.addEventListener('mouseleave', () => ChatWidget.open());
```

## Backend NestJS requerido

El widget necesita un backend con WebSocket. El servidor debe:

1. Escuchar en el namespace `/chat`
2. Recibir el evento `message` con este payload:

```typescript
{
  text:      string;
  sessionId: string;    // ID único por navegador (persistente en localStorage)
  timestamp: string;    // ISO date string
  channel:   'widget';
  meta: {
    url:       string;  // URL de la página donde está instalado
    referrer:  string;
    userAgent: string;
  }
}
```

3. Responder con UNO de estos eventos:

```typescript
// Opción A: streaming token a token
socket.emit('token', 'Hola ');
socket.emit('token', 'mundo');
socket.emit('done');

// Opción B: respuesta directa
socket.emit('reply', { text: 'Hola mundo' });

// Error
socket.emit('chat_error', { message: 'Error procesando' });
```

## Sesiones

Cada visitante tiene un `sessionId` único y persistente en `localStorage`.
Si el usuario cierra y vuelve a abrir el navegador, mantiene la misma sesión.
El backend puede usar este ID para persistir el historial de conversación.

## Servir el archivo

### Opción 1: CDN propio (recomendado en producción)
```
Sube chat-widget.js a tu CDN y enlázalo directamente.
```

### Opción 2: Servir desde NestJS
```typescript
// En main.ts
app.useStaticAssets(join(__dirname, '..', 'public'));
// Coloca chat-widget.js en /public/chat-widget.js
// Disponible en: https://tu-servidor.com/chat-widget.js
```

### Opción 3: npm package (para proyectos React/Vue)
```bash
# Si lo publicas como paquete:
npm install @tu-empresa/chat-widget
```
```javascript
import '@tu-empresa/chat-widget';
window.ChatWidgetConfig = { serverUrl: '...' };
```

## Estructura de archivos

```
widget-sdk/
├── dist/
│   └── chat-widget.js    ← El script final (este es el que instalas)
├── demo/
│   └── index.html        ← Página de ejemplo
└── README.md
```
