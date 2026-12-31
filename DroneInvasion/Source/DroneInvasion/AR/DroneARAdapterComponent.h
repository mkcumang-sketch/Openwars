#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "DroneARAdapterComponent.generated.h"

UENUM(BlueprintType)
enum class EDroneARState : uint8
{
    Fallback3DRoom,
    ScanningPlanes,
    ReadyAnchored,
    TrackingLost,
    PermissionDenied
};

UCLASS(ClassGroup=(Custom), meta=(BlueprintSpawnableComponent))
class DRONEINVASION_API UDroneARAdapterComponent : public UActorComponent
{
    GENERATED_BODY()

public:
    UPROPERTY(BlueprintReadOnly, Category="AR")
    EDroneARState State = EDroneARState::Fallback3DRoom;

    UFUNCTION(BlueprintCallable, Category="AR")
    void StartARSession();

    UFUNCTION(BlueprintCallable, Category="AR")
    void ResetARAnchor();
};
