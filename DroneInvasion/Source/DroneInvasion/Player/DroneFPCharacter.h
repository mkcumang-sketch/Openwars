#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "DroneFPCharacter.generated.h"

class UCameraComponent;
class USkeletalMeshComponent;
class UDroneWeaponComponent;
class UDroneHealthComponent;
class UDroneARAdapterComponent;

UCLASS()
class DRONEINVASION_API ADroneFPCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    ADroneFPCharacter();

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Camera")
    TObjectPtr<UCameraComponent> FirstPersonCamera;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Mesh")
    TObjectPtr<USkeletalMeshComponent> FirstPersonArms;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Combat")
    TObjectPtr<UDroneWeaponComponent> WeaponComponent;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Combat")
    TObjectPtr<UDroneHealthComponent> HealthComponent;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="AR")
    TObjectPtr<UDroneARAdapterComponent> ARAdapter;
};
