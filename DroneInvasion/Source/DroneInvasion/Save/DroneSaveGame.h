#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "DroneSaveGame.generated.h"

UCLASS()
class DRONEINVASION_API UDroneSaveGame : public USaveGame
{
    GENERATED_BODY()

public:
    UPROPERTY(BlueprintReadWrite)
    FString Callsign;

    UPROPERTY(BlueprintReadWrite)
    int32 BestWave = 1;

    UPROPERTY(BlueprintReadWrite)
    int32 TotalKills = 0;

    UPROPERTY(BlueprintReadWrite)
    int64 HighScore = 0;

    UPROPERTY(BlueprintReadWrite)
    float SensitivityX = 1.0f;

    UPROPERTY(BlueprintReadWrite)
    FString PayloadChecksum;
};
