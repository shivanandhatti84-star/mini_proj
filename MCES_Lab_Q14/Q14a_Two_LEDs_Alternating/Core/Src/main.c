/* USER CODE BEGIN Header */
/**
  ******************************************************************************
  * @file           : main.c
  * @brief          : Question 14(a) - Alternate two LEDs (PA5, PB0) with 1000 ms delay
  * @board          : STM32 NUCLEO-F446RE (180 MHz SYSCLK)
  ******************************************************************************
  */
/* USER CODE END Header */

#include "main.h"

/* Private function prototypes -----------------------------------------------*/
void SystemClock_Config(void);
static void MX_GPIO_Init(void);

/* ============================================================================
 * PART 1: INITIALIZATION
 * Why: The MCU starts in a reset state with peripheral clocks gated OFF and
 * GPIO pins in analog/high-impedance mode to save power. We must initialize
 * the HAL, boost the system clock to 180 MHz, and configure PA5 and PB0 as
 * push-pull outputs before driving the LEDs.
 * ============================================================================ */
int main(void)
{
  /* Initialize the HAL library, Flash prefetch, and SysTick (1 ms timebase
     required by HAL_Delay). */
  HAL_Init();

  /* Configure the system clock to 180 MHz so timing functions and peripherals
     run at the target deterministic frequency. */
  SystemClock_Config();

  /* Enable GPIOA and GPIOB peripheral clocks and configure PA5 (LED1) and
     PB0 (LED2) as digital outputs in a known OFF state. */
  MX_GPIO_Init();

/* ============================================================================
 * PART 2: MAIN LOOP
 * Why: Embedded applications must run continuously without returning from main().
 * The superloop alternates LED1 and LED2 every 1000 ms indefinitely.
 * ============================================================================ */
  while (1)
  {
    /* Turn LED1 (PA5) ON and LED2 (PB0) OFF so only one LED conducts at a time
       (active-HIGH logic). */
    HAL_GPIO_WritePin(GPIOA, GPIO_PIN_5, GPIO_PIN_SET);
    HAL_GPIO_WritePin(GPIOB, GPIO_PIN_0, GPIO_PIN_RESET);

    /* Hold this state for 1000 ms using the SysTick 1 ms counter so the human
       eye can clearly see the alternation. */
    HAL_Delay(1000);

    /* Invert both outputs: turn LED1 (PA5) OFF and LED2 (PB0) ON. */
    HAL_GPIO_WritePin(GPIOA, GPIO_PIN_5, GPIO_PIN_RESET);
    HAL_GPIO_WritePin(GPIOB, GPIO_PIN_0, GPIO_PIN_SET);

    /* Hold the second state for 1000 ms to create a symmetric 50% duty cycle
       alternating blink (2 s total period). */
    HAL_Delay(1000);
  }
}

/**
  * @brief  System Clock Configuration (180 MHz SYSCLK from 16 MHz HSI)
  * @note   If you use CubeMX with the NUCLEO-F446RE board preset (8 MHz HSE
  *         Bypass), keep CubeMX's generated SystemClock_Config() at 180 MHz.
  */
void SystemClock_Config(void)
{
  RCC_OscInitTypeDef RCC_OscInitStruct = {0};
  RCC_ClkInitTypeDef RCC_ClkInitStruct = {0};

  /* Enable Power Control clock and Voltage Scale 1 so the core silicon can
     safely operate up to 180 MHz. */
  __HAL_RCC_PWR_CLK_ENABLE();
  __HAL_PWR_VOLTAGESCALING_CONFIG(PWR_REGULATOR_VOLTAGE_SCALE1);

  /* Configure HSI (16 MHz) -> PLL (M=8, N=180, P=2) = 180 MHz SYSCLK. */
  RCC_OscInitStruct.OscillatorType = RCC_OSCILLATORTYPE_HSI;
  RCC_OscInitStruct.HSIState = RCC_HSI_ON;
  RCC_OscInitStruct.HSICalibrationValue = RCC_HSICALIBRATION_DEFAULT;
  RCC_OscInitStruct.PLL.PLLState = RCC_PLL_ON;
  RCC_OscInitStruct.PLL.PLLSource = RCC_PLLSOURCE_HSI;
  RCC_OscInitStruct.PLL.PLLM = 8;
  RCC_OscInitStruct.PLL.PLLN = 180;
  RCC_OscInitStruct.PLL.PLLP = RCC_PLLP_DIV2;
  RCC_OscInitStruct.PLL.PLLQ = 2;
  RCC_OscInitStruct.PLL.PLLR = 2;
  if (HAL_RCC_OscConfig(&RCC_OscInitStruct) != HAL_OK)
  {
    Error_Handler();
  }

  /* Activate Over-Drive mode; required by STM32F446RE for frequencies > 168 MHz. */
  if (HAL_PWREx_EnableOverDrive() != HAL_OK)
  {
    Error_Handler();
  }

  /* Set bus dividers: AHB = 180 MHz, APB1 = 45 MHz (max), APB2 = 90 MHz (max).
     5 Flash wait states prevent instruction fetch corruption at 180 MHz. */
  RCC_ClkInitStruct.ClockType = RCC_CLOCKTYPE_HCLK | RCC_CLOCKTYPE_SYSCLK
                              | RCC_CLOCKTYPE_PCLK1 | RCC_CLOCKTYPE_PCLK2;
  RCC_ClkInitStruct.SYSCLKSource = RCC_SYSCLKSOURCE_PLLCLK;
  RCC_ClkInitStruct.AHBCLKDivider = RCC_SYSCLK_DIV1;
  RCC_ClkInitStruct.APB1CLKDivider = RCC_HCLK_DIV4;
  RCC_ClkInitStruct.APB2CLKDivider = RCC_HCLK_DIV2;

  if (HAL_RCC_ClockConfig(&RCC_ClkInitStruct, FLASH_LATENCY_5) != HAL_OK)
  {
    Error_Handler();
  }
}

/**
  * @brief  GPIO Initialization Function for LED1 (PA5) and LED2 (PB0)
  */
static void MX_GPIO_Init(void)
{
  GPIO_InitTypeDef GPIO_InitStruct = {0};

  /* Enable AHB1 clocks for GPIOA and GPIOB; without clocks, register writes
     to the ports are ignored. */
  __HAL_RCC_GPIOA_CLK_ENABLE();
  __HAL_RCC_GPIOB_CLK_ENABLE();

  /* Pre-load output data registers to LOW so LEDs do not glitch ON when
     switched from analog/input mode to output mode. */
  HAL_GPIO_WritePin(GPIOA, GPIO_PIN_5, GPIO_PIN_RESET);
  HAL_GPIO_WritePin(GPIOB, GPIO_PIN_0, GPIO_PIN_RESET);

  /* Configure PA5 (LED1) as push-pull output, no internal pull resistors. */
  GPIO_InitStruct.Pin = GPIO_PIN_5;
  GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
  GPIO_InitStruct.Pull = GPIO_NOPULL;
  GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_LOW;
  HAL_GPIO_Init(GPIOA, &GPIO_InitStruct);

  /* Configure PB0 (LED2) as push-pull output, no internal pull resistors. */
  GPIO_InitStruct.Pin = GPIO_PIN_0;
  GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
  GPIO_InitStruct.Pull = GPIO_NOPULL;
  GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_LOW;
  HAL_GPIO_Init(GPIOB, &GPIO_InitStruct);
}

/* ============================================================================
 * PART 3: INTERRUPT HANDLERS
 * Why: Even though 14(a) uses polling delay (HAL_Delay) rather than a TIM2
 * interrupt, HAL_Delay internally depends on the Cortex-M4 SysTick interrupt
 * firing every 1 ms. CubeMX places SysTick_Handler() in Core/Src/stm32f4xx_it.c,
 * which calls HAL_IncTick() to advance the millisecond counter.
 * ============================================================================ */

/**
  * @brief  This function is executed in case of error occurrence.
  */
void Error_Handler(void)
{
  __disable_irq();
  while (1)
  {
  }
}
