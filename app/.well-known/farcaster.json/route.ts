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
    "header": "eyJmaWQiOjExMDg1NzQsInR5cGUiOiJhdXRoIiwia2V5IjoiMHhkODUzOTVERWYzZDYzM0U3ODYyOTFiZjlERTU0ZDMyNGVlYkM3OTE3In0",
    "payload": "eyJkb21haW4iOiJibGluay1tYXJrZXRzLWJsdWUudmVyY2VsLmFwcCJ9",
    "signature": "DLeIquky7mMiwRtx3d6Pjkbo5jKcxX55ZJU79Ygg4qQqKcxWNFhKRQyGdy9spfmf5G8DpSFudwpwpEw8Pd0/8Rw="
  }
  };

  return NextResponse.json(farcasterConfig);
}
