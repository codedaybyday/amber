---
alwaysApply: false
description: API 路由编写规范 — 编辑 amber-server/src/modules/ 下 controller/dto 时生效
paths: amber-server/src/modules/**
---

# API 路由规范（NestJS）

## 新端点模板

```typescript
// dto.ts
export class MyBodyDto {
  @IsString() declare path: string;
  @IsOptional() @IsBoolean() declare flag?: boolean;
}

// my.controller.ts
@Controller('my')
export class MyController {
  constructor(private readonly myService: MyService) {}

  @Post()
  async doIt(@Body() body: MyBodyDto) {
    return this.myService.doIt(body);
  }
}
```

1. 控制器只做参数接收与响应整形，业务放 service。
2. 需要跳过鉴权时加 `@Public()`（仅 login / check 这类公开端点）。
3. 新模块在 `app.module.ts` 的 `imports` 注册；路由前缀 `/api` 由 `main.ts` 的 `setGlobalPrefix` 统一提供，控制器里不要再写 `api`。
4. DTO 校验交给全局 `ValidationPipe`（`whitelist: true`、`transform: true`），不要手写校验。

## 强制要求

1. **DTO 校验** — 所有 query / body 必须有 class-validator 装饰器；`@Type(() => Number)` 处理数字参数。
2. **Path 安全** — 接受用户路径必须 `safeResolveRel(mediaRoot, rel)`，禁止手拼绝对路径。
3. **缓存失效** — 变更类操作（rename / delete / flatten / favorite）后必须 `clearFileCache()`。
4. **async 必须 await** — 控制器里 `await` service 调用；不要把 Promise 塞进 `{ ok: true, result }`（会被序列化成 `{}`）。
5. **错误语义** — 抛 `HttpException` / 业务异常，让 Nest 统一处理；不要 `try {} catch {}` 吞掉异常返回 `ok: false` 而丢失原因。
6. **配置注入** — 用 `@Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>`，不要直接读 `process.env`。

## 常见陷阱

- **id 与 path 双通道**：`dislike` 同时支持 base64 id 和相对路径；id 解码后必须再校验落在 `MEDIA_ROOT` 内。
- **`startsWith` 前缀校验不可靠**：见 `safeResolveRel` 的已知弱点，改动路径校验时改为 `path.relative()`。
- **静态资源不走 guard**：`/media-files` 由 `ServeStaticModule` 直出，`@Public()` 只对 controller handler 生效。

## 响应格式

```typescript
// 成功：直接返回数据对象（Nest 自动 JSON 化）
return { ok: true, items, total, offset, limit, hasMore }

// 失败：抛异常
throw new HttpException('missing path', HttpStatus.BAD_REQUEST)
```
