/* USER CODE BEGIN Header */
/**
  ******************************************************************************
  * @file           : main.c
  * @brief          : Question 14(b) - Buzzer on PB0: 5 s OFF, 3 s ON via TIM2 IT
  * @board          : STM32 NUCLEO-F446RE (180 MHz SYSCLK, 90 MHz TIM2CLK)
  ******************************************************************************
  */
/* USER CODE END Header */

#include "main.h"

/* Private variables ---------------------------------------------------------*/
TIM_HandleTypeDef htim2;

/* Volatile counters shared with TIM2 ISR so compiler optimizations never
   cache stale values and CubeIDE Live Expressions can monitor them. */
volatile uint16_t tim2_ticks = 0;  /* Counts 10 ms timer interrupts */
volatile uint8_t buzzer_state = 0; /* 0 = OFF (5 s phase), 1 = ON (3 s phase) */

/* Private function prototypes -----------------------------------------------*/
void SystemClock_Config(void);
static void MX_GPIO_Init(void);
static void MX_TIM2_Init(void);

/* ============================================================================
 * PART 1: INITIALIZATION
 * Why: Hardware peripherals start powered down with clocks disabled. We must
 * configure the 180 MHz system clock (giving TIM2 a 90 MHz clock), set PB0 as
 * an output starting LOW (buzzer silent), configure TIM2 for a 10 ms period,
 * and start TIM2 in interrupt mode so timing is hardware-driven.
 * ============================================================================ */
int main(void)
{
  /* Initialize HAL, Flash interface, and SysTick timebase. */
  HAL_Init();

  /* Configure SYSCLK = 180 MHz, PCLK1 = 45 MHz, and TIM2CLK = 90 MHz. */
  SystemClock_Config();

  /* Enable GPIOB clock and configure PB0 as push-pull output (initially LOW). */
  MX_GPIO_Init();

  /* Configure TIM2 with PSC = 89 and ARR = 9999 for a 10 ms update period. */
  MX_TIM2_Init();

  /* Enable TIM2 update interrupt and start the counter so the CPU receives
     an interrupt every 10 ms without polling. */
  if (HAL_TIM_Base_Start_IT(&htim2) != HAL_OK)
  {
    Error_Handler();
  }

/* ============================================================================
 * PART 2: MAIN LOOP
 * Why: Keeps the microcontroller alive while freeing the main CPU thread from
 * busy-wait delays. All buzzer timing happens deterministically in the TIM2
 * interrupt callback.
 * ============================================================================ */
  while (1)
  {
    /* Idle loop: buzzer timing is handled asynchronously by TIM2 interrupts. */
  }
}

/**
  * @brief  System Clock Configuration (180 MHz SYSCLK, 90 MHz TIM2CLK)
  * @note   APB1 divider = /4 -> PCLK1 = 45 MHz; STM32F4 hardware doubles APB1
  *         clock for timers when APB1 prescaler != 1, yielding TIM2CLK = 90 MHz.
  */
void SystemClock_Config(void)
{
  RCC_OscInitTypeDef RCC_OscInitStruct = {0};
  RCC_ClkInitTypeDef RCC_ClkInitStruct = {0};

  /* Enable Power Control clock and Voltage Scale 1 for 180 MHz operation. */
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

  /* Enable Over-Drive mode required on STM32F446RE above 168 MHz. */
  if (HAL_PWREx_EnableOverDrive() != HAL_OK)
  {
    Error_Handler();
  }

  /* AHB = 180 MHz, APB1 = 45 MHz (TIM2CLK = 90 MHz), APB2 = 90 MHz. */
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
  * @brief  TIM2 Initialization Function (10 ms interrupt interval)
  * @note   f_cnt = 90 MHz / (89 + 1) = 1 MHz (1 us tick)
  *         f_upd = 1 MHz / (9999 + 1) = 100 Hz -> T = 10 ms
  */
static void MX_TIM2_Init(void)
{
  TIM_ClockConfigTypeDef sClockSourceConfig = {0};
  TIM_MasterConfigTypeDef sMasterConfig = {0};

  /* Set up TIM2 to count up from 0 to 9999 at 1 MHz, overflowing every 10 ms.
     HAL_TIM_Base_Init() invokes HAL_TIM_Base_MspInit() in stm32f4xx_hal_msp.c
     to enable TIM2's APB1 clock and NVIC interrupt. */
  htim2.Instance = TIM2;
  htim2.Init.Prescaler = 89;
  htim2.Init.CounterMode = TIM_COUNTERMODE_UP;
  htim2.Init.Period = 9999;
  htim2.Init.ClockDivision = TIM_CLOCKDIVISION_DIV1;
  htim2.Init.AutoReloadPreload = TIM_AUTORELOAD_PRELOAD_DISABLE;
  if (HAL_TIM_Base_Init(&htim2) != HAL_OK)
  {
    Error_Handler();
  }

  /* Select internal APB1 timer clock (90 MHz) instead of an external trigger. */
  sClockSourceConfig.ClockSource = TIM_CLOCKSOURCE_INTERNAL;
  if (HAL_TIM_ConfigClockSource(&htim2, &sClockSourceConfig) != HAL_OK)
  {
    Error_Handler();
  }

  /* Disable master/slave synchronization since TIM2 runs standalone. */
  sMasterConfig.MasterOutputTrigger = TIM_TRGO_RESET;
  sMasterConfig.MasterSlaveMode = TIM_MASTERSLAVEMODE_DISABLE;
  if (HAL_TIMEx_MasterConfigSynchronization(&htim2, &sMasterConfig) != HAL_OK)
  {
    Error_Handler();
  }
}

/**
  * @brief  GPIO Initialization Function for Buzzer (PB0)
  */
static void MX_GPIO_Init(void)
{
  GPIO_InitTypeDef GPIO_InitStruct = {0};

  /* Enable AHB1 clock for GPIOB so PB0 configuration and writes take effect. */
  __HAL_RCC_GPIOB_CLK_ENABLE();

  /* Force PB0 LOW before enabling output driver so the buzzer starts OFF. */
  HAL_GPIO_WritePin(GPIOB, GPIO_PIN_0, GPIO_PIN_RESET);

  /* Configure PB0 as push-pull digital output to drive active-HIGH buzzer. */
  GPIO_InitStruct.Pin = GPIO_PIN_0;
  GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
  GPIO_InitStruct.Pull = GPIO_NOPULL;
  GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_LOW;
  HAL_GPIO_Init(GPIOB, &GPIO_InitStruct);
}

/* ============================================================================
 * PART 3: INTERRUPT HANDLERS
 * Why: When TIM2 overflows every 10 ms, TIM2_IRQHandler() in stm32f4xx_it.c
 * calls HAL_TIM_IRQHandler(&htim2), which clears the update flag (UIF) and
 * invokes HAL_TIM_PeriodElapsedCallback(). Counting 10 ms ticks here ensures
 * exact 5 s OFF (500 ticks) and 3 s ON (300 ticks) intervals without blocking.
 * ============================================================================ */
void HAL_TIM_PeriodElapsedCallback(TIM_HandleTypeDef *htim)
{
  /* Verify the interrupt originated from TIM2 before updating buzzer timing. */
  if (htim->Instance == TIM2)
  {
    tim2_ticks++;

    if (buzzer_state == 0)
    {
      /* Buzzer is currently OFF; wait 500 x 10 ms = 5000 ms (5 seconds). */
      if (tim2_ticks >= 500)
      {
        HAL_GPIO_WritePin(GPIOB, GPIO_PIN_0, GPIO_PIN_SET); /* Turn buzzer ON */
        buzzer_state = 1;
        tim2_ticks = 0;
      }
    }
    else
    {
      /* Buzzer is currently ON; wait 300 x 10 ms = 3000 ms (3 seconds). */
      if (tim2_ticks >= 300)
      {
        HAL_GPIO_WritePin(GPIOB, GPIO_PIN_0, GPIO_PIN_RESET); /* Turn buzzer OFF */
        buzzer_state = 0;
        tim2_ticks = 0;
      }
    }
  }
}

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
