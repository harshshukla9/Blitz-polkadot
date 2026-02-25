import { NextResponse } from "next/server";
import { APP_URL } from "../../../lib/constants";

export async function GET() {
  const farcasterConfig = {
    // TODO: Add your own account association
    frame: {
      version: "1",
      name: "Blitz",
      iconUrl: `${APP_URL}/images/icon.png`,
      homeUrl: `${APP_URL}`,
      imageUrl: `${APP_URL}/images/feed.png`,
      screenshotUrls: [],
      tags: ["arbitrum", "farcaster", "miniapp", "template"],
      primaryCategory: "developer-tools",
      buttonTitle: "Play Blitz",
      splashImageUrl: `${APP_URL}/images/splash.png`,
      splashBackgroundColor: "#ffffff",
      webhookUrl: `${APP_URL}/api/webhook`,
    },
    "accountAssociation": {
      header: "eyJmaWQiOjExMDg1NzQsInR5cGUiOiJhdXRoIiwia2V5IjoiMHhkODUzOTVERWYzZDYzM0U3ODYyOTFiZjlERTU0ZDMyNGVlYkM3OTE3In0",
      payload: "eyJkb21haW4iOiJibGl0ei1ibHVzaC52ZXJjZWwuYXBwIn0",
      signature: "yvrBBZb4wBGt/PjXZt4UHJF6qyIlvdS3PZsOHvOTNL4XQmY3MQE0oYyt0nqV8F/viPEl3t5ewqjHc9J0vuOD6xw="
    },
  };

  return NextResponse.json(farcasterConfig);
}
