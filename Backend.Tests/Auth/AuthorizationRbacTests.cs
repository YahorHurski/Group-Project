using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Backend.Model;
using Backend.Services.Auth;
using Backend.Services.Carts;
using Backend.Services.Catalog;
using Backend.Services.Common;
using Backend.Services.DTOs;
using Backend.Services.Orders;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

namespace Backend.Tests.Auth;

/// <summary>
/// HTTP-level role-based access control (RBAC) tests across all controllers.
/// Exercises real JWT generation and ASP.NET Core authentication/authorization middleware
/// without requiring a database.
/// </summary>
public class AuthorizationRbacTests : IClassFixture<AuthorizationRbacTests.RbacApiFactory>
{
    private readonly RbacApiFactory _factory;

    public AuthorizationRbacTests(RbacApiFactory factory) => _factory = factory;

    public static IEnumerable<object[]> AllProtectedEndpoints =>
    [
        ["GET", "/api/auth/me", null!],
        ["GET", "/api/cart", null!],
        ["POST", "/api/cart/items", new AddCartItemRequest { ProductId = 1, Quantity = 1 }],
        ["PUT", "/api/cart/items/1", new UpdateCartItemRequest { Quantity = 2 }],
        ["DELETE", "/api/cart/items/1", null!],
        ["GET", "/api/orders", null!],
        ["POST", "/api/orders", null!],
        ["POST", "/api/products", ValidProduct()],
        ["PUT", "/api/products/1", ValidProduct()],
        ["DELETE", "/api/products/1", null!],
        ["POST", "/api/categories", new CategoryRequest { Name = "Electronics" }],
        ["PUT", "/api/categories/1", new CategoryRequest { Name = "Electronics" }],
        ["DELETE", "/api/categories/1", null!],
        ["GET", "/api/admin/orders", null!],
        ["PUT", "/api/admin/orders/1/status", new UpdateOrderStatusRequest { Status = "Paid" }],
        ["GET", "/api/admin/users", null!],
    ];

    public static IEnumerable<object[]> AdminOnlyEndpoints =>
    [
        ["POST", "/api/products", ValidProduct()],
        ["PUT", "/api/products/1", ValidProduct()],
        ["DELETE", "/api/products/1", null!],
        ["POST", "/api/categories", new CategoryRequest { Name = "Electronics" }],
        ["PUT", "/api/categories/1", new CategoryRequest { Name = "Electronics" }],
        ["DELETE", "/api/categories/1", null!],
        ["GET", "/api/admin/orders", null!],
        ["PUT", "/api/admin/orders/1/status", new UpdateOrderStatusRequest { Status = "Paid" }],
        ["GET", "/api/admin/users", null!],
    ];

    [Theory]
    [MemberData(nameof(AllProtectedEndpoints))]
    public async Task ProtectedEndpoint_WithoutToken_Returns401(string method, string path, object? body)
    {
        var (client, stubs) = _factory.CreateClientWithStubs();

        var response = await SendAsync(client, method, path, body);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(0, stubs.TotalCalls);
    }

    [Fact]
    public async Task ProtectedEndpoint_WithWrongSigningKeyOrMalformedToken_Returns401()
    {
        var (client, stubs) = _factory.CreateClientWithStubs();

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "not-a-valid-jwt");
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/cart")).StatusCode);

        var wrongGenerator = new JwtTokenGenerator(Options.Create(new JwtSettings
        {
            Issuer = "ShopApi",
            Audience = "ShopClient",
            Key = "completely-different-secret-key-0123456789-abcdef",
            ExpirationMinutes = 60
        }));
        var (forgedToken, _) = wrongGenerator.Generate(new User { Id = 1, Email = "admin@test.local", Role = Role.Admin });

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", forgedToken);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/admin/orders")).StatusCode);
        Assert.Equal(0, stubs.TotalCalls);
    }

    [Theory]
    [MemberData(nameof(AdminOnlyEndpoints))]
    public async Task AdminEndpoint_WithUserRole_Returns403AndDoesNotInvokeService(string method, string path, object? body)
    {
        var (client, stubs) = _factory.CreateClientWithStubs(Role.User, userId: 42);

        var response = await SendAsync(client, method, path, body);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(0, stubs.TotalCalls);
    }

    [Fact]
    public async Task UserEndpoints_WithUserRole_SucceedAndUseTokenUserId()
    {
        var (client, stubs) = _factory.CreateClientWithStubs(Role.User, userId: 42);

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/cart")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/cart/items", new AddCartItemRequest { ProductId = 7, Quantity = 2 })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/orders")).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await client.PostAsync("/api/orders", null)).StatusCode);

        Assert.Equal([42, 42], stubs.Cart.SeenUserIds);
        Assert.Equal([42, 42], stubs.Orders.SeenUserIds);
    }

    [Fact]
    public async Task AdminEndpoints_WithAdminRole_AreAllowed()
    {
        var (client, _) = _factory.CreateClientWithStubs(Role.Admin, userId: 1);

        Assert.Equal(HttpStatusCode.Created, (await client.PostAsJsonAsync("/api/products", ValidProduct())).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync("/api/products/1", ValidProduct())).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync("/api/products/1")).StatusCode);

        Assert.Equal(HttpStatusCode.Created, (await client.PostAsJsonAsync("/api/categories", new CategoryRequest { Name = "Books" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync("/api/categories/1", new CategoryRequest { Name = "Books" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync("/api/categories/1")).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/admin/orders")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync("/api/admin/orders/1/status", new UpdateOrderStatusRequest { Status = "Paid" })).StatusCode);
    }

    [Fact]
    public async Task PublicCatalogEndpoints_WithoutToken_Return200()
    {
        var (client, _) = _factory.CreateClientWithStubs();

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/products")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/categories")).StatusCode);
    }

    private static ProductRequest ValidProduct() => new()
    {
        Name = "Laptop",
        Description = "Test product",
        Price = 100m,
        StockQuantity = 5,
        CategoryId = 1
    };

    private static Task<HttpResponseMessage> SendAsync(HttpClient client, string method, string path, object? body)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), path);
        if (body is not null)
        {
            request.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");
        }
        return client.SendAsync(request);
    }

    public sealed record ServiceStubs(StubProductService Products, StubCategoryService Categories, StubCartService Cart, StubOrderService Orders)
    {
        public int TotalCalls => Products.Calls + Categories.Calls + Cart.Calls + Orders.Calls;
    }

    public sealed class StubProductService : IProductService
    {
        private static readonly ProductDto Sample = new(1, "Laptop", null, 100m, 5, 1, "Computers");
        public int Calls { get; private set; }

        public Task<IReadOnlyList<ProductDto>> GetAllAsync(string? search = null, int? categoryId = null, decimal? minPrice = null, decimal? maxPrice = null, bool? inStock = null)
        {
            Calls++;
            return Task.FromResult<IReadOnlyList<ProductDto>>([Sample]);
        }

        public Task<Result<ProductDto>> GetByIdAsync(int id) { Calls++; return Task.FromResult(Result<ProductDto>.Ok(Sample)); }
        public Task<Result<ProductDto>> CreateAsync(ProductRequest request) { Calls++; return Task.FromResult(Result<ProductDto>.Ok(Sample)); }
        public Task<Result<ProductDto>> UpdateAsync(int id, ProductRequest request) { Calls++; return Task.FromResult(Result<ProductDto>.Ok(Sample)); }
        public Task<Result<bool>> DeleteAsync(int id) { Calls++; return Task.FromResult(Result<bool>.Ok(true)); }
    }

    public sealed class StubCategoryService : ICategoryService
    {
        private static readonly CategoryDto Sample = new(1, "Computers");
        public int Calls { get; private set; }

        public Task<IReadOnlyList<CategoryDto>> GetAllAsync() { Calls++; return Task.FromResult<IReadOnlyList<CategoryDto>>([Sample]); }
        public Task<Result<CategoryDto>> GetByIdAsync(int id) { Calls++; return Task.FromResult(Result<CategoryDto>.Ok(Sample)); }
        public Task<Result<CategoryDto>> CreateAsync(CategoryRequest request) { Calls++; return Task.FromResult(Result<CategoryDto>.Ok(Sample)); }
        public Task<Result<CategoryDto>> UpdateAsync(int id, CategoryRequest request) { Calls++; return Task.FromResult(Result<CategoryDto>.Ok(Sample)); }
        public Task<Result<bool>> DeleteAsync(int id) { Calls++; return Task.FromResult(Result<bool>.Ok(true)); }
    }

    public sealed class StubCartService : ICartService
    {
        private static readonly CartDto Empty = new([], 0, 0m);
        public int Calls { get; private set; }
        public List<int> SeenUserIds { get; } = [];

        public Task<CartDto> GetAsync(int userId) { Calls++; SeenUserIds.Add(userId); return Task.FromResult(Empty); }
        public Task<Result<CartDto>> AddItemAsync(int userId, int productId, int quantity) { Calls++; SeenUserIds.Add(userId); return Task.FromResult(Result<CartDto>.Ok(Empty)); }
        public Task<Result<CartDto>> UpdateItemAsync(int userId, int productId, int quantity) { Calls++; SeenUserIds.Add(userId); return Task.FromResult(Result<CartDto>.Ok(Empty)); }
        public Task<Result<CartDto>> RemoveItemAsync(int userId, int productId) { Calls++; SeenUserIds.Add(userId); return Task.FromResult(Result<CartDto>.Ok(Empty)); }
    }

    public sealed class StubOrderService : IOrderService
    {
        private static readonly OrderDto Sample = new(1, DateTime.UtcNow, "Pending", 100m, 42, "user@test.local", []);
        public int Calls { get; private set; }
        public List<int> SeenUserIds { get; } = [];

        public Task<Result<OrderDto>> CreateFromCartAsync(int userId) { Calls++; SeenUserIds.Add(userId); return Task.FromResult(Result<OrderDto>.Ok(Sample)); }
        public Task<IReadOnlyList<OrderDto>> GetForUserAsync(int userId) { Calls++; SeenUserIds.Add(userId); return Task.FromResult<IReadOnlyList<OrderDto>>([Sample]); }
        public Task<IReadOnlyList<OrderDto>> GetAllAsync(OrderStatus? status = null) { Calls++; return Task.FromResult<IReadOnlyList<OrderDto>>([Sample]); }
        public Task<Result<OrderDto>> UpdateStatusAsync(int orderId, OrderStatus newStatus) { Calls++; return Task.FromResult(Result<OrderDto>.Ok(Sample)); }
    }

    public sealed class RbacApiFactory : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseSetting("Database:MigrateOnStartup", "false");
            builder.UseSetting("Jwt:Key", "rbac-integration-tests-secret-key-0123456789-abcdef");
            builder.UseSetting("Jwt:Issuer", "ShopApi");
            builder.UseSetting("Jwt:Audience", "ShopClient");
        }

        public (HttpClient Client, ServiceStubs Stubs) CreateClientWithStubs(Role? role = null, int userId = 1)
        {
            var stubs = new ServiceStubs(
                new StubProductService(),
                new StubCategoryService(),
                new StubCartService(),
                new StubOrderService());

            var factory = WithWebHostBuilder(b => b.ConfigureTestServices(services =>
            {
                services.RemoveAll<IProductService>();
                services.RemoveAll<ICategoryService>();
                services.RemoveAll<ICartService>();
                services.RemoveAll<IOrderService>();
                services.AddSingleton<IProductService>(stubs.Products);
                services.AddSingleton<ICategoryService>(stubs.Categories);
                services.AddSingleton<ICartService>(stubs.Cart);
                services.AddSingleton<IOrderService>(stubs.Orders);
            }));

            var client = factory.CreateClient();
            if (role is not null)
            {
                using var scope = factory.Services.CreateScope();
                var generator = scope.ServiceProvider.GetRequiredService<IJwtTokenGenerator>();
                var (token, _) = generator.Generate(new User
                {
                    Id = userId,
                    Email = $"{role.ToString()!.ToLowerInvariant()}@test.local",
                    Role = role.Value
                });
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
            }

            return (client, stubs);
        }
    }
}
