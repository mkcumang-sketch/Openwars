#pragma once

#include "CoreMinimal.h"
#include "AIController.h"
#include "DroneAIController.generated.h"

UENUM(BlueprintType)
enum class EDroneAIState : uint8
{
    Hover,
    Flank,
    Evade,
    Suppress,
    Retreat
};

UCLASS()
class DRONEINVASION_API ADroneAIController : public AAIController
{
    GENERATED_BODY()

public:
    UPROPERTY(BlueprintReadOnly, Category="AI")
    EDroneAIState CurrentState = EDroneAIState::Hover;
};
