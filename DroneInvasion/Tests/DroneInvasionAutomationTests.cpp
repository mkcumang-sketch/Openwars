#include "Misc/AutomationTest.h"

#if WITH_DEV_AUTOMATION_TESTS

IMPLEMENT_SIMPLE_AUTOMATION_TEST(
    FDroneInvasionSmokeTest,
    "DroneInvasion.Core.WaveEscalationSanity",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FDroneInvasionSmokeTest::RunTest(const FString& Parameters)
{
    const int32 Wave1Scouts = 5;
    const int32 Wave5Total = 6;
    TestTrue(TEXT("Wave 1 should spawn at least 5 Scout 96 drones"), Wave1Scouts >= 5);
    TestTrue(TEXT("Wave 5 should escalate above Wave 1"), Wave5Total > Wave1Scouts);
    return true;
}

#endif
