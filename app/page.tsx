import Scene from "@/components/scene";
import NetworkControls from "@/components/network-controls";
import { BVHContextProvider } from "@/components/context/bvh-context";
import { ViewContextProvider } from "@/components/context/view-context";
import { SDFContextProvider } from "@/components/context/sdf-context";

export default function Home() {
  return (
    <main className="bg-zinc-50 font-sans dark:bg-black">
        <BVHContextProvider>
            <SDFContextProvider>
                <ViewContextProvider>
                    <Scene>
                        <NetworkControls />
                    </Scene>
                </ViewContextProvider>
            </SDFContextProvider>
        </BVHContextProvider>
    </main>
  );
}
