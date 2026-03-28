import StartClient from "@/app/start/start-client";
import { appConfig } from "@/lib/config";
export default function StartPage() {
  return (
    <StartClient
      title={appConfig.custom.title}
      asciiBrand={appConfig.custom.asciiBrand}
      externalResources={appConfig.externalResources}
    />
  );
}
