#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "DroneRadarComponent.generated.h"

USTRUCT(BlueprintType)
struct FDroneRadarBlip
{
    GENERATED_BODY()

    UPROPERTY(BlueprintReadOnly)
    FVector2D NormalizedOffset = FVector2D::ZeroVector;

    UPROPERTY(BlueprintReadOnly)
    bool bIsBoss = false;
};

UCLASS(ClassGroup=(Custom), meta=(BlueprintSpawnableComponent))
class DRONEINVASION_API UDroneRadarComponent : public UActorComponent
{
    GENERATED_BODY()

public:
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category="Radar")
    float RadarRangeMeters = 14.f;

    UFUNCTION(BlueprintCallable, Category="Radar")
    TArray<FDroneRadarBlip> CollectActiveBlips() const;
};
