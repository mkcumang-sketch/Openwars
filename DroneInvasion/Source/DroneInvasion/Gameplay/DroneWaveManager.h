#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "DroneWaveManager.generated.h"

USTRUCT(BlueprintType)
struct FDroneWaveDefinition
{
    GENERATED_BODY()

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    int32 WaveNumber = 1;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    int32 ScoutCount = 5;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    int32 HeavyCount = 0;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    bool bSpawnBoss = false;
};

UCLASS()
class DRONEINVASION_API ADroneWaveManager : public AActor
{
    GENERATED_BODY()

public:
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category="Waves")
    TArray<FDroneWaveDefinition> WaveDefinitions;

    UPROPERTY(BlueprintReadOnly, Category="Waves")
    int32 CurrentWave = 1;

    UPROPERTY(BlueprintReadOnly, Category="Waves")
    int32 EnemiesRemaining = 0;

    UFUNCTION(BlueprintCallable, Category="Waves")
    void StartWave(int32 WaveIndex);
};
