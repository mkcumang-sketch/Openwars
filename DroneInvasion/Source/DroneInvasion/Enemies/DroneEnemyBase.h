#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "DroneEnemyBase.generated.h"

UENUM(BlueprintType)
enum class EDroneEnemyClass : uint8
{
    Scout96,
    HeavyAttack,
    Interceptor,
    SphereBoss01
};

UCLASS()
class DRONEINVASION_API ADroneEnemyBase : public APawn
{
    GENERATED_BODY()

public:
    ADroneEnemyBase();

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category="Drone")
    EDroneEnemyClass EnemyClass = EDroneEnemyClass::Scout96;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category="Drone")
    FName StencilCode = TEXT("96");

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Replicated, Category="Stats")
    float Health = 65.f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Replicated, Category="Stats")
    float Shield = 0.f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category="Stats")
    float WeakpointRadiusCm = 24.f;

    UFUNCTION(BlueprintCallable, Category="Combat")
    float ApplyProjectileDamage(float BaseDamage, bool bWeakpointHit);

protected:
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;
};
