# DRONE INVASION — UE5 Architecture & Workstation Setup Checklist

This directory holds the clean **Unreal Engine 5.4+** C++ project skeleton prepared during Phase 0/1 (Option C Hybrid). It mirrors the shared architecture blueprint (`Game Clients → Shared Unreal Game Core → Online Services → Data Infrastructure`).

> **Note:** This skeleton could not be compiled inside the current machine because Unreal Engine 5, MSVC/Visual Studio 2022, Android NDK, and Xcode are not installed (see `../IMPLEMENTATION_AUDIT.md`). Meanwhile, the playable 3D vertical slice runs live in `../apps/web` + `../apps/server`.

## Directory Layout
- `DroneInvasion.uproject` — UE5 project descriptor (`EnhancedInput`, `CommonUI`, `Niagara`, `GoogleARCore`, `AppleARKit`, `OnlineSubsystemUtils`).
- `Config/` — `DefaultEngine.ini`, `DefaultGame.ini`, `DefaultInput.ini`, `DefaultScalability.ini` (`L_LivingRoom` default map, Lumen/VSM desktop defaults, Android API 26–34, iOS 15+ Metal).
- `Source/DroneInvasion/` — Modular C++ headers for `Core`, `Player`, `Weapons`, `Enemies`, `AI`, `Gameplay`, `AR`, `UI`, and `Save`.
- `Tests/` — Unreal Automation test stub (`DroneInvasion.Core.WaveEscalationSanity`).

## Next Steps on a UE5 Workstation (32+ GB RAM, RTX GPU)
1. Install Unreal Engine 5.4+, Visual Studio 2022 (Desktop C++ workload), Android NDK r26+ (for Android/ARCore), or Xcode on macOS (for iOS/ARKit).
2. Right-click `DroneInvasion.uproject` → **Generate Visual Studio project files**.
3. Implement `.cpp` bodies for `ADroneGameMode`, `ADroneFPCharacter`, `ADroneEnemyBase`, `ADroneWaveManager`, `UDroneARAdapterComponent`, and `UDroneRadarComponent`.
4. Import photorealistic `L_LivingRoom` PBR assets, rigged first-person tactical arms + matte-black rifle, and Scout `96` / Heavy / Boss Sphere `01` skeletal meshes into `Content/`.
5. Connect multiplayer endpoints to the existing authoritative backend (`../apps/server`) and PostgreSQL/Supabase schema (`../supabase/migrations/`).
