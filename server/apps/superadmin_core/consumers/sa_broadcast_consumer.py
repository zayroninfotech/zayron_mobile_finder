# WebSocket consumer for SuperAdmin real-time broadcasts

import json
from channels.generic.websocket import AsyncWebsocketConsumer


class SuperAdminBroadcastConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.user = self.scope["user"]
        if self.user.is_anonymous or self.user.role != "SUPERADMIN":
            await self.close()
            return

        self.room_group_name = "superadmin_broadcast"

        await self.channel_layer.group_add(self.room_group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.room_group_name, self.channel_name)

    async def receive(self, text_data):
        data = json.loads(text_data)
        # Handle incoming messages if needed
        pass

    async def broadcast_message(self, event):
        await self.send(text_data=json.dumps(event["data"]))
