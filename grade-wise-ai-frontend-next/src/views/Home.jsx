import { cn } from "@/lib/cn.js";
import { page } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useAuthStore from "@/features/auth/store.js"
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import HomeHero from "@/views/Home/components/HomeHero.jsx";
import HomeFeatures from "@/views/Home/components/HomeFeatures.jsx";
import HomeCta from "@/views/Home/components/HomeCta.jsx";

function Home() {
  const { user } = useAuthStore()

  return (
    <div className={cn(page, "overflow-x-hidden")}>

      <AmbientBackground />

      <MainLandmark className="relative z-10">
        <HomeHero user={user} />
        <HomeFeatures />
        <HomeCta user={user} />
      </MainLandmark>
    </div>
  )
}

export default Home
