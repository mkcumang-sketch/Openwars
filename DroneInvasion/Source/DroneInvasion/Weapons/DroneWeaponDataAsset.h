#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "DroneWeaponDataAsset.generated.h"

UENUM(BlueprintType)
enum class EDroneWeaponClass : uint8
{
    AssaultRifle,
    TacticalSMG,
    CombatShotgun,
    SniperRifle,
    EnergyRifle
};

UCLASS(BlueprintType)
class DRONEINVASION_API UDroneWeaponDataAsset : public UDataAsset
{
    GENERATED_BODY()

public:
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly)
    FName WeaponCode;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly)
    FText DisplayName;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly)
    EDroneWeaponClass WeaponClass = EDroneWeaponClass::AssaultRifle;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly)
    float Damage = 26.f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly)
    float WeakpointMultiplier = 1.65f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly)
    float FireIntervalSeconds = 0.14f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly)
    int32 MagazineSize = 20;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly)
    float ReloadDurationSeconds = 1.35f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly)
    float RangeMeters = 45.f;
};
