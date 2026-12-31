#pragma once

#include "CoreMinimal.h"
#include "Engine/GameInstance.h"
#include "DroneGameInstance.generated.h"

UENUM(BlueprintType)
enum class EDroneSessionMode : uint8
{
    Solo,
    MultiplayerPublic,
    PrivateRoom,
    ARLivingRoom
};

UCLASS()
class DRONEINVASION_API UDroneGameInstance : public UGameInstance
{
    GENERATED_BODY()

public:
    UPROPERTY(BlueprintReadWrite, Category="Session")
    EDroneSessionMode ActiveMode = EDroneSessionMode::Solo;

    UPROPERTY(BlueprintReadWrite, Category="Session")
    FString BackendBaseUrl;

    UPROPERTY(BlueprintReadWrite, Category="Session")
    FString OperatorCallsign;
};
