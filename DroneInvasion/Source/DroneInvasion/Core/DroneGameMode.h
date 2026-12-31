#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "DroneGameMode.generated.h"

class ADroneWaveManager;

UCLASS()
class DRONEINVASION_API ADroneGameMode : public AGameModeBase
{
    GENERATED_BODY()

public:
    ADroneGameMode();

protected:
    virtual void BeginPlay() override;

    UPROPERTY(EditDefaultsOnly, Category="Waves")
    TSubclassOf<ADroneWaveManager> WaveManagerClass;

    UPROPERTY(BlueprintReadOnly, Category="Waves")
    TObjectPtr<ADroneWaveManager> ActiveWaveManager;
};
